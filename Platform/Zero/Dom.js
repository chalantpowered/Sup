const Dom = (function () {
  const Lower = function (Name) {
    return Name.charAt(0).toLowerCase() + Name.slice(1);
  };

  const Add = function (Parent, Kid) {
    if (Kid === null || Kid === undefined || Kid === false) return;
    if (Array.isArray(Kid)) {
      Kid.forEach(function (Item) { Add(Parent, Item); });
      return;
    }
    Parent.appendChild(typeof Kid === "object" ? Kid : document.createTextNode(String(Kid)));
  };

  const Make = function (Tag, Props) {
    const Element = document.createElement(Tag);
    const Given = Props || {};
    Object.keys(Given).forEach(function (Key) {
      const Value = Given[Key];
      if (Value === null || Value === undefined) return;
      if (typeof Value === "function") Element.addEventListener(Lower(Key), Value);
      else if (Key === "Text") Element.textContent = Value;
      else if (Key === "Class") Element.className = Value;
      else if (Key === "Html") Element.innerHTML = Value;
      else Element[Lower(Key)] = Value;
    });
    for (let Index = 2; Index < arguments.length; Index++) Add(Element, arguments[Index]);
    return Element;
  };

  const Clear = function (Element) {
    while (Element.firstChild) Element.removeChild(Element.firstChild);
    return Element;
  };

  const Fill = function (Element) {
    Clear(Element);
    for (let Index = 1; Index < arguments.length; Index++) Add(Element, arguments[Index]);
    return Element;
  };

  const Flat = function (List, Out) {
    List.forEach(function (Item) {
      if (Item === null || Item === undefined || Item === false) return;
      if (Array.isArray(Item)) Flat(Item, Out);
      else Out.push(Item);
    });
    return Out;
  };

  const Patch = function (Element, List) {
    const Want = Flat([List], []);
    const Keep = new Set(Want);
    Array.prototype.slice.call(Element.children).forEach(function (Kid) { if (!Keep.has(Kid)) Element.removeChild(Kid); });
    Want.forEach(function (Kid, Index) {
      const At = Element.children[Index] || null;
      if (At !== Kid) Element.insertBefore(Kid, At);
    });
    return Element;
  };

  const Time = function (Millis) {
    return Millis ? new Date(Millis).toLocaleString() : "";
  };

  const Short = function (Text, Count) {
    return Text.length > Count ? Text.slice(0, Count) + "…" : Text;
  };

  const Words = function (Text) {
    return String(Text || "").split(",").map(function (Item) { return Item.trim(); }).filter(Boolean);
  };

  return { Make: Make, Clear: Clear, Fill: Fill, Patch: Patch, Time: Time, Short: Short, Words: Words };
})();

if (typeof module !== "undefined") module.exports = Dom;
