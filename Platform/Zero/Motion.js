const Motion = (function () {
  const Gray = "#7a7a7a";

  const Pick = function (Value, Fallback) {
    return Number.isInteger(Value) ? Value : Fallback;
  };

  const Plan = function (Style) {
    const Base = Config.Motion;
    const Over = Style || {};
    return {
      Blank: Pick(Over.Blank, Base.Blank),
      Appear: Pick(Over.Appear, Base.Appear),
      Fade: Base.Fade,
      Dim: Pick(Over.Dim, Base.Dim),
      Ramp: Base.Ramp,
      Hold: Pick(Over.Hold, Base.Hold),
      Linger: Pick(Over.Linger, Base.Linger),
      Tail: Pick(Over.Tail, Base.Tail),
      Dissolve: Pick(Over.Dissolve, Base.Dissolve),
      Floor: Pick(Over.Floor, Base.Floor)
    };
  };

  const Tune = function (Cover, Settings) {
    Cover.style.setProperty("--Appear", Settings.Appear + "ms");
    Cover.style.setProperty("--Fade", Settings.Fade + "ms");
    Cover.style.setProperty("--Dim", Settings.Dim + "ms");
    Cover.style.setProperty("--Ramp", Settings.Ramp + "ms");
  };

  const Swapper = function (Layers, Delay) {
    let Front = -1;
    let Out = -1;
    let Wanted = "";
    let Busy = false;
    let Timer = 0;

    const Settle = function () {
      Busy = false;
      Out = -1;
      Layers.forEach(function (Layer, Index) {
        if (Index !== Front) Layer.textContent = "";
      });
      if (Wanted !== Layers[Front].textContent) Begin(Wanted);
    };

    const Begin = function (Next) {
      const Old = Front;
      let Back = 0;
      while (Back === Old || Back === Out) Back++;
      Layers[Back].textContent = Next;
      Layers[Back].style.opacity = "1";
      if (Old >= 0) Layers[Old].style.opacity = "0";
      Out = Old;
      Front = Back;
      Busy = true;
      clearTimeout(Timer);
      Timer = setTimeout(Settle, Delay());
    };

    return function (Next, Hard) {
      Wanted = Next;
      if (Front >= 0 && Layers[Front].textContent === Next) return;
      if (Busy && !Hard) return;
      Begin(Next);
    };
  };

  const Meter = function (Fill) {
    let Real = 0;
    let Level = 0;
    let Aim = null;
    return {
      Real: function (Fraction) {
        Real = Math.max(Real, Fraction);
      },
      Aim: function (Now, Finish) {
        Aim = { From: Level, Start: Now, End: Finish };
      },
      Aimed: function () {
        return Aim !== null;
      },
      Draw: function (Now, Zero, Total) {
        if (Aim) {
          Level = Aim.From + (1 - Aim.From) * Math.min(1, (Now - Aim.Start) / Math.max(1, Aim.End - Aim.Start));
        } else {
          Level = Math.max(Level, Math.min(Real, Math.min(1, Math.max(0, (Now - Zero) / Total))));
        }
        Fill.style.width = (Level * 100).toFixed(2) + "%";
      }
    };
  };

  const Dim = function (Cover, Fill) {
    Cover.classList.add("Failed");
    Fill.style.background = Gray;
  };

  const Veil = function (Source, Move) {
    const Copy = Move ? Source : Source.cloneNode(true);
    const Rules = Array.from(document.querySelectorAll("style")).map(function (Item) { return Item.textContent; }).join("\n");
    return function (Dissolve) {
      const Host = document.createElement("div");
      Host.style.cssText = "position:fixed;inset:0;z-index:2147483647;pointer-events:none;opacity:1;transition:opacity " + Dissolve + "ms ease";
      const Shadow = Host.attachShadow({ mode: "closed" });
      const Sheet = document.createElement("style");
      Sheet.textContent = Rules;
      Shadow.appendChild(Sheet);
      Shadow.appendChild(Copy);
      document.documentElement.appendChild(Host);
      void Host.offsetWidth;
      requestAnimationFrame(function () { Host.style.opacity = "0"; });
      setTimeout(function () { Host.remove(); }, Dissolve + 250);
    };
  };

  return { Plan: Plan, Tune: Tune, Swapper: Swapper, Meter: Meter, Dim: Dim, Veil: Veil };
})();

if (typeof module !== "undefined") module.exports = Motion;
