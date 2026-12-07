const Web = (function () {
  const Create = function (Options) {
    const Kit = Options.Kit;
    const Db = Options.Db;

    const Mark = function (Problem) {
      if (Problem && Problem.code === "permission-denied") Problem.Code = "Denied";
      else if (Problem && Problem.code === "not-found") Problem.Code = "Missing";
      else if (Problem && !Problem.Code) Problem.Code = "Failed";
      throw Problem;
    };

    const Plain = function (Value) {
      if (Value === null || typeof Value !== "object") return Value;
      if (typeof Value.toMillis === "function") return Value.toMillis();
      if (typeof Value.toUint8Array === "function") return Value.toUint8Array();
      if (Array.isArray(Value)) return Value.map(Plain);
      const Data = {};
      Object.keys(Value).forEach(function (Key) { Data[Key] = Plain(Value[Key]); });
      return Data;
    };

    const Turn = function (Value) {
      if (Object.prototype.toString.call(Value) === "[object Uint8Array]") return Kit.Bytes.fromUint8Array(Value);
      if (Value === null || typeof Value !== "object" || typeof Value.Sentinel !== "string") return Value;
      if (Value.Sentinel === "Now") return Kit.serverTimestamp();
      if (Value.Sentinel === "Union") return Kit.arrayUnion.apply(null, Value.Values);
      if (Value.Sentinel === "Remove") return Kit.arrayRemove.apply(null, Value.Values);
      if (Value.Sentinel === "Increment") return Kit.increment(Value.Amount);
      throw new Error("Unknown sentinel " + Value.Sentinel);
    };

    const Commit = function (Writes) {
      const Batch = Kit.writeBatch(Db);
      Writes.forEach(function (Item) {
        const Reference = Kit.doc(Db, Item.Path);
        if (Item.Kind === "Delete") return Batch.delete(Reference);
        if (Item.Kind === "Set") {
          const Data = {};
          Object.keys(Item.Data).forEach(function (Key) { Data[Key] = Turn(Item.Data[Key]); });
          return Batch.set(Reference, Data);
        }
        const Pairs = [];
        Item.Fields.forEach(function (Pair) {
          Pairs.push(new Kit.FieldPath(...Pair[0]), Turn(Pair[1]));
        });
        Batch.update(Reference, ...Pairs);
      });
      return Batch.commit().catch(Mark);
    };

    const Get = async function (Path) {
      const Snapshot = await Kit.getDoc(Kit.doc(Db, Path)).catch(Mark);
      return Snapshot.exists() ? { Id: Snapshot.id, Data: Plain(Snapshot.data()) } : null;
    };

    const Build = function (Collection, Shape) {
      const Parts = [];
      ((Shape && Shape.Where) || []).forEach(function (Rule) { Parts.push(Kit.where(Rule[0], Rule[1], Rule[2])); });
      ((Shape && Shape.Order) || []).forEach(function (Rule) { Parts.push(Kit.orderBy(Rule[0], Rule[1])); });
      if (Shape && Shape.Limit) Parts.push(Kit.limit(Shape.Limit));
      return Kit.query(Shape && Shape.Group ? Kit.collectionGroup(Db, Collection) : Kit.collection(Db, Collection), ...Parts);
    };

    const Rows = function (Snapshot) {
      return Snapshot.docs.map(function (Item) { return { Id: Item.id, Path: Item.ref.path, Data: Plain(Item.data({ serverTimestamps: "estimate" })) }; });
    };

    const Query = async function (Collection, Shape) {
      return Rows(await Kit.getDocs(Build(Collection, Shape)).catch(Mark));
    };

    const Watch = function (Collection, Shape, Callback, Failed) {
      return Kit.onSnapshot(Build(Collection, Shape), function (Snapshot) { Callback(Rows(Snapshot)); }, Failed);
    };

    const NewId = function () {
      return Kit.doc(Kit.collection(Db, "Ids")).id;
    };

    return { Uid: Options.Uid, Commit: Commit, Get: Get, Query: Query, Watch: Watch, NewId: NewId };
  };

  return { Create: Create };
})();

if (typeof module !== "undefined") module.exports = Web;
