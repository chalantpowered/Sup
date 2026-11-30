const Frontend = (function () {
  const Lines = [];

  const Journal = function () {
    const Text = Array.prototype.map.call(arguments, function (Part) {
      if (Part && Part.stack) return Part.stack;
      if (Part && typeof Part === "object") {
        try {
          return JSON.stringify(Part);
        } catch (Failure) {
          return String(Part);
        }
      }
      return String(Part);
    }).join(" ");
    Lines.push(new Date().toISOString().slice(11, 23) + " " + Text.slice(0, 1500));
    if (Lines.length > Config.LogLines) Lines.splice(0, Lines.length - Config.LogLines);
    try {
      localStorage.setItem(Config.LogKey, JSON.stringify(Lines));
    } catch (Failure) {}
  };

  const Titles = {
    Offline: ["You're offline", "Connect to the internet once to download Zero. After that it opens offline too."],
    Unreachable: ["Can't reach Zero right now", "The download servers didn't answer. Check your connection, then try again."],
    Integrity: ["The download was damaged", "It didn't match its signed checksum, so it was thrown away. Try again."],
    Signature: ["Release not trusted", "The release manifest failed its signature check, so nothing was opened."],
    Format: ["Release not readable", "The release manifest is malformed. Try again in a minute."],
    Corrupt: ["Saved copy is damaged", "Connect to the internet to download Zero again."],
    Unsupported: ["This browser can't run the launcher", "Update Chrome, Edge, Safari or Firefox and try again."]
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
    const Cover = document.getElementById("Cover");
    const Fill = document.getElementById("Fill");
    const Status = document.getElementById("Status");
    const Failure = document.getElementById("Failure");
    const Stamp = document.getElementById("Stamp");
    let Shown = 0;

    const Show = function (Fraction, Text) {
      Shown = Math.max(Shown, Fraction);
      Fill.style.width = (Shown * 100).toFixed(2) + "%";
      if (Text) Status.textContent = Text;
    };

    const Abort = function (Title, Text) {
      Journal("FAIL", Title, "-", Text);
      Failure.querySelector("b").textContent = Title;
      Failure.querySelector("span").textContent = Text;
      Cover.classList.add("Failed");
      Status.textContent = "";
      requestAnimationFrame(function () { Failure.classList.add("On"); });
    };

    Failure.addEventListener("click", function (Event) {
      const Button = Event.target.closest("button");
      if (!Button) return;
      const Log = Failure.querySelector("pre");
      if (Button.dataset.act === "Retry") location.reload();
      else if (Button.dataset.act === "Details") {
        Failure.classList.toggle("Open");
        Log.textContent = Lines.slice(-60).join("\n");
        Log.scrollTop = Log.scrollHeight;
        Button.textContent = Failure.classList.contains("Open") ? "Hide details" : "Show details";
      } else if (Button.dataset.act === "Copy") {
        const Text = Lines.join("\n");
        (navigator.clipboard ? navigator.clipboard.writeText(Text) : Promise.reject()).then(
          function () { Button.textContent = "Copied"; },
          function () {
            Failure.classList.add("Open");
            Log.textContent = Text;
            Button.textContent = "Select and copy";
          }
        );
      }
    });

    window.addEventListener("error", function (Event) {
      Journal("ERROR", Event.message || "resource failed", Event.filename ? Event.filename.split("/").pop() + ":" + Event.lineno : "");
    });
    window.addEventListener("unhandledrejection", function (Event) {
      Journal("UNHANDLED", Event.reason || "");
    });

    Journal("=== Zero launcher", location.protocol === "file:" ? "(local file)" : location.origin);
    Journal("ua", navigator.userAgent);
    Journal("device", { cores: navigator.hardwareConcurrency, memory: navigator.deviceMemory, screen: screen.width + "x" + screen.height, ratio: window.devicePixelRatio, online: navigator.onLine });

    const Absent = Missing();
    if (Absent.length) {
      Journal("missing", Absent.join(","));
      return Abort(Titles.Unsupported[0], Titles.Unsupported[1]);
    }

    navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(function () {});

    const Engine = Backend.Create({
      Config: Config,
      Fetch: fetch.bind(window),
      Subtle: crypto.subtle,
      Store: Backend.Database(Config),
      Sleep: function (Time) { return new Promise(function (Resolve) { setTimeout(Resolve, Time); }); },
      Now: Date.now,
      Log: Journal,
      Report: function (Event) { Show(Event.Fraction, Event.Text); }
    });

    let Result = null;
    try {
      Result = await Engine.Run();
    } catch (Problem) {
      Journal("launch failed", Problem);
      const Known = Titles[Problem.Code] || Titles.Unreachable;
      return Abort(Known[0], Known[1]);
    }

    Journal("opening", Result.Version, Result.Origin, Result.Bytes.length);
    Stamp.textContent = "Zero " + Result.Version;
    Status.textContent = "Starting";
    Show(1);
    await new Promise(function (Resolve) { setTimeout(Resolve, 250); });

    try {
      sessionStorage.setItem(Config.HandoffKey, JSON.stringify({ Version: Result.Version, Origin: Result.Origin, At: Date.now() }));
    } catch (Problem) {}

    const Page = new TextDecoder("utf-8").decode(Result.Bytes);
    document.open();
    for (let From = 0; From < Page.length; ) {
      let To = Math.min(Page.length, From + Config.WriteChunk);
      const Last = Page.charCodeAt(To - 1);
      if (To < Page.length && Last >= 0xd800 && Last <= 0xdbff) To++;
      document.write(Page.slice(From, To));
      From = To;
    }
    document.close();
  };

  return { Start: Start, Journal: Journal };
})();

if (typeof module !== "undefined") module.exports = Frontend;
