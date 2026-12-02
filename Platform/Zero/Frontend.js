const Frontend = (function () {
  const Pause = function (Time) {
    return new Promise(function (Resolve) { setTimeout(Resolve, Time); });
  };

  const Inline = function (Bytes, Kind) {
    let Binary = "";
    for (let From = 0; From < Bytes.length; From += 32768) {
      Binary += String.fromCharCode.apply(null, Bytes.subarray(From, From + 32768));
    }
    return "data:" + Kind + ";base64," + btoa(Binary);
  };

  const Missing = function () {
    const Needs = [
      ["indexedDB", typeof indexedDB !== "undefined"],
      ["fetch", typeof fetch === "function"],
      ["streams", typeof ReadableStream === "function"],
      ["crypto", Boolean(window.crypto && window.crypto.subtle)],
      ["TextDecoder", typeof TextDecoder === "function"]
    ];
    return Needs.filter(function (Need) { return !Need[1]; }).map(function (Need) { return Need[0]; });
  };

  const Start = async function () {
    let Born = Date.now();
    let Anchor = Born;
    const Cover = document.getElementById("Cover");
    const Stage = document.getElementById("Stage");
    const Fill = document.getElementById("Fill");
    const Before = document.getElementById("Before");
    const Edition = document.getElementById("Edition");
    const After = document.getElementById("After");
    const Note = document.getElementById("Note");
    const Logo = Cover.querySelector(".Logo");
    const Icon = document.getElementById("Icon");
    const Plain = {
      Title: document.title,
      Icon: Icon.getAttribute("href"),
      Kind: Icon.getAttribute("type"),
      Logo: Array.from(Logo.childNodes),
      Left: Config.Product + " {Version}",
      Note: Note.textContent,
      Mode: "Full",
      Accent: "#25D366"
    };
    let Version = "";
    let Updating = false;
    let Applied = null;
    let Open = false;
    let Seen = false;
    let Raised = 0;
    let Failed = null;
    let Alive = Born;
    let Playing = false;
    let Decided = false;
    let Opening = Promise.resolve();
    let Played = Config.Shipped;
    let Last;
    let Replay = false;
    try {
      Last = localStorage.getItem(Config.Intro.Key);
    } catch (Failure) {
      Last = undefined;
    }
    window.addEventListener("keydown", function (Event) {
      if (Event.key.toLowerCase() !== "r" || Event.metaKey || Event.ctrlKey || Event.altKey) return;
      Replay = true;
      try {
        localStorage.removeItem(Config.Intro.Key);
      } catch (Failure) {}
    });
    const Shelf = document.getElementById("Baseline");
    let Direct = Last === null && Boolean(Shelf && Shelf.textContent.trim().length > 2);
    let Packed;

    const Baseline = function () {
      if (Packed !== undefined) return Packed;
      Packed = null;
      try {
        const Data = JSON.parse(Shelf.textContent);
        const Binary = atob(Data.Bytes);
        const Bytes = new Uint8Array(Binary.length);
        for (let Index = 0; Index < Binary.length; Index++) Bytes[Index] = Binary.charCodeAt(Index);
        Packed = { Envelope: Data.Envelope, Bytes: Bytes };
      } catch (Failure) {}
      return Packed;
    };

    const Timing = function () {
      const Style = (Applied && Applied.Spec.Cover) || {};
      const Plan = Motion.Plan(Style);
      Plan.Mode = (Style.Mode || Plain.Mode).toLowerCase();
      return Plan;
    };

    const Zero = function () {
      return Born + Timing().Blank;
    };

    const Meter = Motion.Meter(Fill);
    const Swap = Motion.Swapper(Array.from(Edition.children), function () { return Timing().Fade; });
    Motion.Tune(Cover, Timing());

    const Unveil = function () {
      if (Seen || Playing) return;
      Seen = true;
      Cover.classList.add("Shown");
    };

    const Words = function (Hard) {
      const Style = (Applied && Applied.Spec.Cover) || {};
      const Left = Style.Left !== undefined ? Style.Left : Plain.Left;
      const Cut = Left.indexOf("{Version}");
      Before.textContent = Cut === -1 ? Left + " " : Left.slice(0, Cut);
      After.textContent = Cut === -1 ? "" : Left.slice(Cut + "{Version}".length);
      const Up = Updating && Open;
      if (Up && !Raised) Raised = Date.now();
      Swap(Failed ? "Error " + Failed : Up ? "(Updating)" : Cut === -1 ? "" : Version, Hard);
      Note.textContent = Style.Note !== undefined ? Style.Note : Plain.Note;
    };

    const Draw = function () {
      const Now = Date.now();
      const Plan = Timing();
      if (!Meter.Aimed() && !Failed && Now - Alive > Config.Net.Watchdog) {
        Abort("E13", "no progress for " + Config.Net.Watchdog + " ms");
        return;
      }
      if (Playing || Direct) return;
      if (!Seen && Now >= Zero()) Unveil();
      if (!Open && Now - Zero() >= Plan.Hold) {
        Open = true;
        Words();
      }
      Meter.Draw(Now, Zero(), Plan.Hold + Plan.Fade + Plan.Linger + Plan.Fade + Plan.Tail);
    };

    const Ticker = setInterval(Draw, 50);

    const Show = function (Fraction) {
      Meter.Real(Fraction);
      Draw();
    };

    const Ready = async function () {
      while (!Open) await Pause(25);
    };

    const Abort = function (Code, Detail) {
      if (Failed) return;
      Failed = Code;
      clearInterval(Ticker);
      Motion.Dim(Cover, Fill);
      if (!Seen) setTimeout(Unveil, Math.max(0, Zero() - Date.now()));
      Updating = false;
      Words(true);
      Errors.Record(Code, Detail, Version || Config.Shipped);
    };

    const Skin = function (Look, Saved) {
      Applied = Look || null;
      const Spec = Look ? Look.Spec : {};
      const Style = Spec.Cover || {};
      Motion.Tune(Cover, Timing());
      Cover.dataset.mode = (Style.Mode || Plain.Mode).toLowerCase();
      if (!Failed) Fill.style.background = Style.Accent || Plain.Accent;
      document.title = Spec.Title || Plain.Title;
      if (Look && Look.Favicon) {
        Icon.setAttribute("type", Backend.Kind(Spec.Favicon.File));
        Icon.setAttribute("href", Inline(Look.Favicon, Backend.Kind(Spec.Favicon.File)));
      } else {
        Icon.setAttribute("type", Plain.Kind);
        Icon.setAttribute("href", Plain.Icon);
      }
      if (Look && Look.Logo) {
        const Image = document.createElement("img");
        Image.alt = Spec.Title || Plain.Title;
        Image.src = Inline(Look.Logo, Backend.Kind(Spec.Logo.File));
        Logo.replaceChildren(Image);
      } else {
        Logo.replaceChildren(...Plain.Logo);
      }
      Words();
      if (Saved && !Decided) {
        Decided = true;
        const Flag = Spec.Intro;
        if (!Playing && !Seen && Last !== undefined && Style.Mode !== "Skip" && Flag && Flag.Play === "Update" && Look.Video && Look.Version && Look.Version !== Last) Perform(Look, Look.Version, false);
      }
    };

    const Reveal = function () {
      const Plan = Timing();
      Direct = false;
      Stage.style.transitionDuration = Plan.Appear + "ms";
      Stage.classList.add("Out");
      setTimeout(function () { Stage.classList.remove("On"); }, Plan.Appear + 50);
      Born = Date.now() - Plan.Blank;
      Anchor = Date.now();
      Open = false;
      Raised = 0;
      Unveil();
      Words();
    };

    const Finale = function (Quiet) {
      Playing = false;
      try {
        if (!Replay) localStorage.setItem(Config.Intro.Key, Played);
      } catch (Failure) {}
      if (!Quiet) Reveal();
    };

    const Perform = function (Look, Mark, Quiet) {
      Playing = true;
      Played = Mark;
      Stage.classList.add("On");
      let Source;
      try {
        Source = Look && Look.Video ? Intro.Clip({ Bytes: Look.Video, Kind: Backend.Kind(Look.Spec.Intro.Video.File) }) : Intro.Run({ Stage: Stage });
      } catch (Problem) {
        Source = Promise.resolve();
      }
      Opening = Source.then(function () { Finale(Quiet); }, function () { Finale(Quiet); });
    };

    const Handoff = function (Result, Plan, Keep) {
      try {
        sessionStorage.setItem(Config.Page.Handoff, JSON.stringify({ Version: Result.Version, Origin: Result.Origin, At: Date.now() }));
      } catch (Problem) {}

      const Tab = Applied && Applied.Spec.Keep !== false ? {
        Title: Applied.Spec.Title || "",
        Icon: Applied.Favicon ? { Url: Inline(Applied.Favicon, Backend.Kind(Applied.Spec.Favicon.File)), Kind: Backend.Kind(Applied.Spec.Favicon.File) } : null
      } : null;

      clearInterval(Ticker);
      let Mount = null;
      if (Plan.Dissolve > 0) {
        if (Keep) {
          Mount = Motion.Veil(Keep, true);
        } else {
          Fill.style.width = "100%";
          Mount = Motion.Veil(Cover);
        }
      }
      const Page = new TextDecoder("utf-8").decode(Result.Bytes);
      document.open();
      for (let From = 0; From < Page.length; ) {
        let To = Math.min(Page.length, From + Config.Page.Chunk);
        const Tip = Page.charCodeAt(To - 1);
        if (To < Page.length && Tip >= 0xd800 && Tip <= 0xdbff) To++;
        document.write(Page.slice(From, To));
        From = To;
      }
      document.close();
      if (Mount) Mount(Plan.Dissolve);

      if (Tab) {
        if (Tab.Title) document.title = Tab.Title;
        if (Tab.Icon) {
          for (const Old of document.querySelectorAll('link[rel~="icon"]')) Old.remove();
          const Link = document.createElement("link");
          Link.rel = "icon";
          Link.type = Tab.Icon.Kind;
          Link.href = Tab.Icon.Url;
          document.head.appendChild(Link);
        }
      }
    };

    const Absent = Missing();
    if (Absent.length) {
      return Abort("E10", "missing: " + Absent.join(", ") + (window.isSecureContext === false ? " | page is not a secure context" : ""));
    }

    if (Last === null) Perform(null, Config.Shipped, Direct);

    navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(function () {});

    const Engine = Backend.Create({
      Config: Config,
      Fetch: fetch.bind(window),
      Subtle: crypto.subtle,
      Store: Backend.Database(Config),
      Sleep: Pause,
      Now: Date.now,
      Baseline: Baseline,
      Report: function (Event) {
        Alive = Date.now();
        const Next = Event.Version || Config.Shipped;
        if (Event.Updating) Updating = true;
        if (!Updating && Next !== Version) {
          Version = Next;
          Words();
        }
        Show(Event.Fraction);
      },
      Skin: Skin
    });

    if (Direct) {
      let Local = null;
      let Trouble = null;
      try {
        Local = await Engine.Local();
      } catch (Problem) {
        Trouble = Problem;
      }
      await Opening;
      if (Trouble || Failed) {
        Reveal();
        if (Trouble) Abort(Errors.Which(Trouble), Errors.Describe(Trouble));
        return;
      }
      try {
        Handoff(Local, Timing(), Stage);
      } catch (Problem) {
        Reveal();
        Abort("E12", Errors.Describe(Problem));
      }
      return;
    }

    let Result = null;
    try {
      Result = await Engine.Run();
    } catch (Problem) {
      return Abort(Errors.Which(Problem), Errors.Describe(Problem));
    }
    if (Failed) return;

    try {
      await Opening;
      const Now = Date.now();
      const Plan = Timing();
      const Real = Result.Origin === "Network";
      const Quick = Plan.Mode !== "full" || !Real;
      let Finish = Plan.Mode === "skip" ? Now : Math.max(Anchor + Plan.Floor, Zero() + Plan.Appear + 250, Now + 250);
      if (!Quick) {
        const Us = Raised || Math.max(Zero() + Plan.Hold, Now);
        Finish = Math.max(Us + Plan.Fade + Plan.Linger, Now) + Plan.Fade + Plan.Tail;
      }
      Meter.Aim(Now, Finish);
      Show(1);
      if (Quick) {
        Updating = false;
        Version = Result.Version;
        Words();
        const Wait = Finish - Date.now();
        if (Wait > 0) await Pause(Wait);
      } else {
        Words();
        await Ready();
        const Rest = Raised + Plan.Fade + Plan.Linger - Date.now();
        if (Rest > 0) await Pause(Rest);
        Updating = false;
        Version = Result.Version;
        Words();
        await Pause(Plan.Fade + Plan.Tail);
      }
      Handoff(Result, Plan, null);
    } catch (Problem) {
      clearInterval(Ticker);
      Abort("E12", Errors.Describe(Problem));
    }
  };

  return { Start: Start };
})();

if (typeof module !== "undefined") module.exports = Frontend;
