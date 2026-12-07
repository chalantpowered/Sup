const Rest = (function () {
  const Operators = {
    "==": "EQUAL",
    "!=": "NOT_EQUAL",
    "<": "LESS_THAN",
    "<=": "LESS_THAN_OR_EQUAL",
    ">": "GREATER_THAN",
    ">=": "GREATER_THAN_OR_EQUAL",
    "array-contains": "ARRAY_CONTAINS",
    "array-contains-any": "ARRAY_CONTAINS_ANY",
    "in": "IN"
  };

  const Quote = function (Segment) {
    return /^[A-Za-z_][A-Za-z_0-9]*$/.test(Segment) ? Segment : "`" + Segment.replace(/\\/g, "\\\\").replace(/`/g, "\\`") + "`";
  };

  const Dotted = function (Field) {
    return Field.map(Quote).join(".");
  };

  const Raw = function (Value) {
    return Object.prototype.toString.call(Value) === "[object Uint8Array]";
  };

  const Encode = function (Value) {
    if (Value === null || Value === undefined) return { nullValue: null };
    if (typeof Value === "boolean") return { booleanValue: Value };
    if (typeof Value === "number") return Number.isInteger(Value) ? { integerValue: String(Value) } : { doubleValue: Value };
    if (typeof Value === "string") return { stringValue: Value };
    if (Value instanceof Date) return { timestampValue: Value.toISOString() };
    if (Raw(Value)) return { bytesValue: Buffer.from(Value.buffer, Value.byteOffset, Value.byteLength).toString("base64") };
    if (Array.isArray(Value)) return { arrayValue: { values: Value.map(Encode) } };
    const Fields = {};
    Object.keys(Value).forEach(function (Key) { Fields[Key] = Encode(Value[Key]); });
    return { mapValue: { fields: Fields } };
  };

  const Decode = function (Value) {
    if ("nullValue" in Value) return null;
    if ("booleanValue" in Value) return Value.booleanValue;
    if ("integerValue" in Value) return Number(Value.integerValue);
    if ("doubleValue" in Value) return Value.doubleValue;
    if ("stringValue" in Value) return Value.stringValue;
    if ("timestampValue" in Value) return Date.parse(Value.timestampValue);
    if ("bytesValue" in Value) return new Uint8Array(Buffer.from(Value.bytesValue, "base64"));
    if ("arrayValue" in Value) return (Value.arrayValue.values || []).map(Decode);
    if ("mapValue" in Value) return Unpack(Value.mapValue.fields || {});
    if ("referenceValue" in Value) return Value.referenceValue;
    return null;
  };

  const Unpack = function (Fields) {
    const Data = {};
    Object.keys(Fields).forEach(function (Key) { Data[Key] = Decode(Fields[Key]); });
    return Data;
  };

  const Transform = function (Field, Value) {
    const Path = Dotted(Field);
    if (Value.Sentinel === "Now") return { fieldPath: Path, setToServerValue: "REQUEST_TIME" };
    if (Value.Sentinel === "Union") return { fieldPath: Path, appendMissingElements: { values: Value.Values.map(Encode) } };
    if (Value.Sentinel === "Remove") return { fieldPath: Path, removeAllFromArray: { values: Value.Values.map(Encode) } };
    if (Value.Sentinel === "Increment") return { fieldPath: Path, increment: Encode(Value.Amount) };
    throw new Error("Unknown sentinel " + Value.Sentinel);
  };

  const Special = function (Value) {
    return Value !== null && typeof Value === "object" && typeof Value.Sentinel === "string";
  };

  const Place = function (Fields, Field, Value) {
    let Here = Fields;
    for (let Index = 0; Index < Field.length - 1; Index++) {
      const Key = Field[Index];
      if (!Here[Key]) Here[Key] = { mapValue: { fields: {} } };
      Here = Here[Key].mapValue.fields;
    }
    Here[Field[Field.length - 1]] = Encode(Value);
  };

  const Create = function (Options) {
    const Root = "projects/" + Options.Project + "/databases/" + (Options.Database || "(default)") + "/documents";
    const Base = Options.Base.replace(/\/$/, "");

    const Call = async function (Method, Address, Body) {
      const Headers = { "Content-Type": "application/json" };
      const Token = Options.Token ? await Options.Token() : null;
      if (Token) Headers.Authorization = "Bearer " + Token;
      const Response = await fetch(Base + "/" + Address, { method: Method, headers: Headers, body: Body ? JSON.stringify(Body) : undefined });
      const Text = await Response.text();
      const Data = Text ? JSON.parse(Text) : {};
      if (!Response.ok) {
        const Problem = new Error((Data.error && Data.error.message) || "HTTP " + Response.status);
        Problem.Code = Response.status === 403 ? "Denied" : Response.status === 404 ? "Missing" : "Failed";
        Problem.Status = Response.status;
        throw Problem;
      }
      return Data;
    };

    const Write = function (Item) {
      const Name = Root + "/" + Item.Path;
      if (Item.Kind === "Delete") return { delete: Name };
      const Fields = {};
      const Mask = [];
      const Transforms = [];
      if (Item.Kind === "Set") {
        Object.keys(Item.Data).forEach(function (Key) {
          const Value = Item.Data[Key];
          if (Special(Value)) Transforms.push(Transform([Key], Value));
          else Fields[Key] = Encode(Value);
        });
        const Result = { update: { name: Name, fields: Fields } };
        if (Transforms.length) Result.updateTransforms = Transforms;
        return Result;
      }
      Item.Fields.forEach(function (Pair) {
        if (Special(Pair[1])) Transforms.push(Transform(Pair[0], Pair[1]));
        else {
          Place(Fields, Pair[0], Pair[1]);
          Mask.push(Dotted(Pair[0]));
        }
      });
      const Result = { update: { name: Name, fields: Fields }, updateMask: { fieldPaths: Mask }, currentDocument: { exists: true } };
      if (Transforms.length) Result.updateTransforms = Transforms;
      return Result;
    };

    const Commit = function (Writes) {
      return Call("POST", Root + ":commit", { writes: Writes.map(Write) });
    };

    const Get = async function (Path) {
      try {
        const Document = await Call("GET", Root + "/" + Path);
        return { Id: Path.split("/").pop(), Data: Unpack(Document.fields || {}) };
      } catch (Problem) {
        if (Problem.Code === "Missing") return null;
        throw Problem;
      }
    };

    const Query = async function (Collection, Shape) {
      const Parts = Collection.split("/");
      const Parent = Shape && Shape.Group ? "" : Parts.slice(0, -1).join("/");
      const Shaped = { from: [{ collectionId: Parts[Parts.length - 1], allDescendants: Boolean(Shape && Shape.Group) }] };
      const Filters = ((Shape && Shape.Where) || []).map(function (Rule) {
        return { fieldFilter: { field: { fieldPath: Dotted([Rule[0]]) }, op: Operators[Rule[1]], value: Encode(Rule[2]) } };
      });
      if (Filters.length === 1) Shaped.where = Filters[0];
      if (Filters.length > 1) Shaped.where = { compositeFilter: { op: "AND", filters: Filters } };
      if (Shape && Shape.Order) Shaped.orderBy = Shape.Order.map(function (Rule) { return { field: { fieldPath: Dotted([Rule[0]]) }, direction: Rule[1] === "desc" ? "DESCENDING" : "ASCENDING" }; });
      if (Shape && Shape.Limit) Shaped.limit = Shape.Limit;
      const Rows = await Call("POST", Root + (Parent ? "/" + Parent : "") + ":runQuery", { structuredQuery: Shaped });
      return Rows.filter(function (Row) { return Row.document; }).map(function (Row) {
        return { Id: Row.document.name.split("/").pop(), Path: Row.document.name.slice(Root.length + 1), Data: Unpack(Row.document.fields || {}) };
      });
    };

    const Watch = function (Collection, Shape, Callback, Failed) {
      let Last = null;
      let Stopped = false;
      let Timer = null;
      const Look = function () {
        Query(Collection, Shape).then(function (Rows) {
          if (Stopped) return;
          const Seen = JSON.stringify(Rows);
          if (Seen !== Last) {
            Last = Seen;
            Callback(Rows);
          }
          Timer = setTimeout(Look, Options.Poll || 150);
          if (Timer && Timer.unref) Timer.unref();
        }, function (Problem) {
          if (!Stopped && Failed) Failed(Problem);
        });
      };
      Look();
      return function () {
        Stopped = true;
        if (Timer) clearTimeout(Timer);
      };
    };

    const NewId = function () {
      const Letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
      const Bytes = crypto.getRandomValues(new Uint8Array(20));
      return Array.from(Bytes, function (Byte) { return Letters[Byte % Letters.length]; }).join("");
    };

    return { Uid: Options.Uid, Commit: Commit, Get: Get, Query: Query, Watch: Watch, NewId: NewId };
  };

  return { Create: Create, Encode: Encode, Decode: Decode, Dotted: Dotted };
})();

if (typeof module !== "undefined") module.exports = Rest;
