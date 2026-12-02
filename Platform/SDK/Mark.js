const Test = require("node:test");
const Assert = require("node:assert/strict");
const Mark = require("../Zero/Mark.js");

const Fake = function () {
  const Calls = { Strokes: [], Clears: 0, Transforms: 0 };
  const Ctx = {
    setTransform: function () { Calls.Transforms++; },
    clearRect: function () { Calls.Clears++; },
    stroke: function () { Calls.Strokes.push(Ctx.strokeStyle); }
  };
  return { Calls: Calls, Canvas: { getContext: function () { return Ctx; } } };
};

Test("the wave draws its extrusion layers back to front, then the face, on a transparent canvas", function () {
  global.Path2D = class {};
  const Made = Fake();
  Assert.equal(Mark.Draw(Made.Canvas, 900, 600, 2, "Low"), true);
  Assert.equal(Made.Canvas.width, 1800);
  Assert.equal(Made.Canvas.height, 1200);
  Assert.equal(Made.Calls.Clears, 1);
  Assert.equal(Made.Calls.Strokes.length, 47);
  Assert.equal(Made.Calls.Strokes[0], "#12703a");
  Assert.equal(Made.Calls.Strokes[Made.Calls.Strokes.length - 1], "#25D366");
  delete global.Path2D;
});

Test("without canvas support the snapshot quietly does nothing", function () {
  Assert.equal(Mark.Draw({}, 900, 600, 1), false);
  Assert.equal(Mark.Draw({ getContext: function () { return null; } }, 900, 600, 1), false);
});

Test("mounting redraws on resize and the stop function removes the listener", function () {
  global.Path2D = class {};
  const Made = Fake();
  const Seen = {};
  const Win = { devicePixelRatio: 1, addEventListener: function (Name, Work) { Seen[Name] = Work; }, removeEventListener: function (Name, Work) { if (Seen[Name] === Work) delete Seen[Name]; } };
  const Stop = Mark.Mount(Made.Canvas, Win);
  const First = Made.Calls.Clears;
  Seen.resize();
  Assert.equal(Made.Calls.Clears, First + 1);
  Stop();
  Assert.equal(Seen.resize, undefined);
  delete global.Path2D;
});

Test("mounting caps the drawn width so a huge snapshot stays cheap", function () {
  global.Path2D = class {};
  const Made = Fake();
  Made.Canvas.clientWidth = 1700;
  Mark.Mount(Made.Canvas, { devicePixelRatio: 3 });
  Assert.ok(Made.Canvas.width <= 2400);
  Assert.ok(Made.Canvas.width >= 2399);
  delete global.Path2D;
});

Test("the two waves are different views and the path is one smooth line of half waves", function () {
  global.Path2D = class { constructor(Text) { this.Text = Text; } };
  const Seen = [];
  const Make = function () {
    const Made = Fake();
    const Real = Made.Canvas.getContext();
    Real.stroke = function (Path) { Seen.push(Path.Text); };
    return { getContext: function () { return Real; } };
  };
  Assert.equal(Mark.Draw(Make(), 900, 600, 1, "Top"), true);
  Assert.equal(Mark.Draw(Make(), 900, 600, 1, "Low"), true);
  Assert.notEqual(Seen[0], Seen[Seen.length - 1]);
  Assert.equal(Mark.Draw(Make(), 900, 600, 1, "Nope"), false);
  const Text = Mark.Wave(2, 100, 30, 0);
  Assert.equal((Text.match(/C/g) || []).length, 2);
  Assert.ok(Text.startsWith("M0,0 C30,-40 70,-40 100,0 C130,40 170,40 200,0"));
  delete global.Path2D;
});

Test("a wave fades in only once it has been drawn, and only once", function () {
  global.Path2D = class {};
  const Made = Fake();
  Made.Canvas.className = "Wave Low";
  Mark.Mount(Made.Canvas, null, "Low");
  Assert.equal(Made.Canvas.className, "Wave Low In");
  Mark.Mount(Made.Canvas, null, "Low");
  Assert.equal(Made.Canvas.className, "Wave Low In");
  delete global.Path2D;
  const Blank = { className: "Wave Low", getContext: function () { return null; } };
  Mark.Mount(Blank, null, "Low");
  Assert.equal(Blank.className, "Wave Low");
});
