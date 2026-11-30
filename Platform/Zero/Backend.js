const Backend = (function () {
  const LaunchError = class extends Error {
    constructor(Code, Message) {
      super(Message);
      this.Code = Code;
    }
  };

  const Quiet = function () {};

  const HexOf = function (Bytes) {
    return Array.from(new Uint8Array(Bytes), function (Byte) {
      return Byte.toString(16).padStart(2, "0");
    }).join("");
  };

  const BytesOfBase64 = function (Text) {
    const Binary = atob(Text);
    const Bytes = new Uint8Array(Binary.length);
    for (let Index = 0; Index < Binary.length; Index++) Bytes[Index] = Binary.charCodeAt(Index);
    return Bytes;
  };

  const ParseVersion = function (Text) {
    const Match = /^(\d{2})\.(\d{2})\.(\d+)$/.exec(String(Text));
    return Match ? [Number(Match[1]), Number(Match[2]), Number(Match[3])] : null;
  };

  const CompareVersions = function (Left, Right) {
    const A = ParseVersion(Left);
    const B = ParseVersion(Right);
    for (let Index = 0; Index < 3; Index++) {
      if (A[Index] !== B[Index]) return A[Index] < B[Index] ? -1 : 1;
    }
    return 0;
  };

  const Megabytes = function (Count) {
    return (Count / 1048576).toFixed(1);
  };

  const Database = function (Settings) {
    const Open = function () {
      return new Promise(function (Resolve, Reject) {
        const Opening = indexedDB.open(Settings.Database, 1);
        Opening.onupgradeneeded = function () {
          Opening.result.createObjectStore(Settings.Store);
        };
        Opening.onsuccess = function () {
          Resolve(Opening.result);
        };
        Opening.onerror = function () {
          Reject(Opening.error);
        };
      });
    };

    const Transact = async function (Mode, Work) {
      const Handle = await Open();
      return new Promise(function (Resolve, Reject) {
        const Transaction = Handle.transaction(Settings.Store, Mode);
        const Result = Work(Transaction.objectStore(Settings.Store));
        Transaction.oncomplete = function () {
          Handle.close();
          Resolve(Result && Result.result);
        };
        Transaction.onerror = Transaction.onabort = function () {
          Handle.close();
          Reject(Transaction.error);
        };
      });
    };

    return {
      Get: function () {
        return Transact("readonly", function (Store) {
          return Store.get(Settings.Key);
        });
      },
      Put: function (Value) {
        return Transact("readwrite", function (Store) {
          return Store.put(Value, Settings.Key);
        });
      }
    };
  };

  const Create = function (Options) {
    const Settings = Options.Config;
    const Fetch = Options.Fetch;
    const Subtle = Options.Subtle;
    const Store = Options.Store;
    const Sleep = Options.Sleep;
    const Now = Options.Now;
    const Log = Options.Log || Quiet;
    const Report = Options.Report || Quiet;

    const Phase = function (Name, Share, Text) {
      const Span = Settings.Phases[Name];
      const Clamped = Math.min(1, Math.max(0, Share));
      Report({ Phase: Name, Fraction: Span[0] + (Span[1] - Span[0]) * Clamped, Text: Text });
    };

    const UrlFor = function (Source, Path) {
      const Filled = Source.Template
        .replace("{Repo}", function () { return Settings.Repo; })
        .replace("{Ref}", function () { return Settings.Branch; })
        .replace("{Path}", function () { return Path; });
      return Source.Bust ? Filled + "?t=" + Now() : Filled;
    };

    const Within = async function (Work, Limit, Controller) {
      const Pending = Promise.resolve(Work);
      Pending.catch(Quiet);
      let Timer = null;
      const Expired = new Promise(function (Resolve, Reject) {
        Timer = setTimeout(function () {
          Controller.abort();
          Reject(new LaunchError("Timeout", "No answer in " + Limit + " ms"));
        }, Limit);
      });
      try {
        return await Promise.race([Pending, Expired]);
      } finally {
        clearTimeout(Timer);
      }
    };

    const Backoff = function (Round) {
      return Sleep(Settings.Backoff * Math.pow(2, Round - 1));
    };

    const Digest = async function (Bytes) {
      return HexOf(await Subtle.digest("SHA-256", Bytes));
    };

    const Check = function (Manifest) {
      const Valid =
        Manifest &&
        Manifest.Product === Settings.Product &&
        ParseVersion(Manifest.Version) !== null &&
        typeof Manifest.Path === "string" &&
        /^[A-Za-z0-9][A-Za-z0-9_\/.-]*$/.test(Manifest.Path) &&
        Manifest.Path.indexOf("..") === -1 &&
        Number.isInteger(Manifest.Size) &&
        Manifest.Size > 0 &&
        Manifest.Size <= Settings.MaxSize &&
        typeof Manifest.Sha256 === "string" &&
        /^[0-9a-f]{64}$/.test(Manifest.Sha256);
      if (!Valid) throw new LaunchError("Format", "The release manifest is malformed");
    };

    const ReadManifest = async function (Text) {
      const Envelope = JSON.parse(Text);
      if (typeof Envelope.Manifest !== "string" || typeof Envelope.Signature !== "string") {
        throw new LaunchError("Format", "The release manifest is malformed");
      }
      const Key = await Subtle.importKey("jwk", Settings.PublicKey, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      const Signed = await Subtle.verify(
        { name: "ECDSA", hash: "SHA-256" },
        Key,
        BytesOfBase64(Envelope.Signature),
        new TextEncoder().encode(Envelope.Manifest)
      );
      if (!Signed) throw new LaunchError("Signature", "The release manifest signature is not valid");
      const Manifest = JSON.parse(Envelope.Manifest);
      Check(Manifest);
      return Manifest;
    };

    const FetchManifest = async function () {
      const Total = Settings.Rounds * Settings.Sources.length;
      let Tried = 0;
      for (let Round = 0; Round < Settings.Rounds; Round++) {
        if (Round) await Backoff(Round);
        for (const Source of Settings.Sources) {
          Phase("Check", Tried / Total, "Checking for updates");
          Tried++;
          const Controller = new AbortController();
          try {
            const Response = await Within(
              Fetch(UrlFor(Source, Settings.Manifest), { cache: "no-store", signal: Controller.signal }),
              Settings.ManifestTimeout,
              Controller
            );
            if (!Response.ok) throw new LaunchError("Status", "HTTP " + Response.status);
            const Text = await Within(Response.text(), Settings.ManifestTimeout, Controller);
            const Manifest = await ReadManifest(Text);
            Log("manifest", Source.Name, Manifest.Version, Manifest.Sha256.slice(0, 12));
            return Manifest;
          } catch (Failure) {
            Log("manifest failed", Source.Name, Failure.Code || "", Failure.message);
          }
        }
      }
      throw new LaunchError("Unreachable", "No source answered with a valid manifest");
    };

    const Transfer = async function (Source, Manifest, Buffer, State, Ranged) {
      const Resume = Ranged && State.Offset > 0;
      const Controller = new AbortController();
      const Init = { cache: "no-store", signal: Controller.signal };
      if (Resume) Init.headers = { Range: "bytes=" + State.Offset + "-" };
      const Response = await Within(Fetch(UrlFor(Source, Manifest.Path), Init), Settings.ConnectTimeout, Controller);
      if (!Response.ok) throw new LaunchError("Status", "HTTP " + Response.status);
      if (Resume && Response.status === 206) {
        const Match = /^bytes (\d+)-/.exec(Response.headers.get("Content-Range") || "");
        if (!Match || Number(Match[1]) !== State.Offset) throw new LaunchError("Range", "The server resumed at the wrong byte");
        State.Resumed = true;
        Log("resumed", Source.Name, State.Offset);
      } else {
        State.Offset = 0;
      }
      const Reader = Response.body.getReader();
      for (;;) {
        const Step = await Within(Reader.read(), Settings.StallTimeout, Controller);
        if (Step.done) break;
        if (State.Offset + Step.value.length > Manifest.Size) {
          Controller.abort();
          throw new LaunchError("Oversized", "The download is larger than the manifest says");
        }
        Buffer.set(Step.value, State.Offset);
        State.Offset += Step.value.length;
        Phase("Download", State.Offset / Manifest.Size, "Downloading " + Megabytes(State.Offset) + " of " + Megabytes(Manifest.Size) + " MB");
      }
      if (State.Offset !== Manifest.Size) throw new LaunchError("Truncated", "The download ended early at " + State.Offset);
    };

    const Download = async function (Manifest, Ranged) {
      const Buffer = new Uint8Array(Manifest.Size);
      const State = { Offset: 0, Resumed: false };
      const Budget = Settings.Rounds * Settings.Sources.length;
      for (let Attempt = 0; Attempt < Budget; Attempt++) {
        if (Attempt && Attempt % Settings.Sources.length === 0) await Backoff(Attempt / Settings.Sources.length);
        const Source = Settings.Sources[Attempt % Settings.Sources.length];
        try {
          await Transfer(Source, Manifest, Buffer, State, Ranged);
          return { Buffer: Buffer, Resumed: State.Resumed };
        } catch (Failure) {
          Log("download failed", Source.Name, Failure.Code || "", Failure.message, "at", State.Offset);
        }
      }
      throw new LaunchError("Unreachable", "No source delivered the release");
    };

    const Acquire = async function (Manifest) {
      let Result = await Download(Manifest, true);
      Phase("Verify", 0, "Verifying");
      if ((await Digest(Result.Buffer)) !== Manifest.Sha256 && Result.Resumed) {
        Log("resumed copy failed verification, starting over");
        Result = await Download(Manifest, false);
        Phase("Verify", 0, "Verifying");
      }
      if ((await Digest(Result.Buffer)) !== Manifest.Sha256) {
        throw new LaunchError("Integrity", "The download does not match its signed checksum");
      }
      Phase("Verify", 1, "Verified");
      return Result.Buffer;
    };

    const Intact = async function (Saved) {
      Phase("Verify", 0, "Verifying saved copy");
      const Good = (await Digest(Saved.Bytes)) === Saved.Sha256;
      Phase("Verify", 1, "Verified");
      if (!Good) Log("saved copy failed verification");
      return Good;
    };

    const Run = async function () {
      Phase("Check", 0, "Checking for updates");
      let Saved = null;
      try {
        Saved = (await Store.Get()) || null;
      } catch (Failure) {
        Log("saved copy unreadable", Failure && Failure.message);
      }
      if (Saved && !(Saved.Bytes && ParseVersion(Saved.Version) && /^[0-9a-f]{64}$/.test(Saved.Sha256 || ""))) Saved = null;
      Log("saved", Saved ? Saved.Version : "none");

      let Manifest = null;
      try {
        Manifest = await FetchManifest();
      } catch (Failure) {
        Log("no manifest", Failure.message);
      }
      if (Manifest && Saved && CompareVersions(Manifest.Version, Saved.Version) < 0) {
        Log("older manifest ignored", Manifest.Version, "<", Saved.Version);
        Manifest = null;
      }

      if (!Manifest) {
        if (Saved && (await Intact(Saved))) {
          return { Bytes: new Uint8Array(Saved.Bytes), Version: Saved.Version, Origin: "Offline" };
        }
        throw new LaunchError(Saved ? "Corrupt" : "Offline", "Nothing to open");
      }

      if (Saved && Saved.Sha256 === Manifest.Sha256 && (await Intact(Saved))) {
        return { Bytes: new Uint8Array(Saved.Bytes), Version: Saved.Version, Origin: "Cache" };
      }

      const Buffer = await Acquire(Manifest);
      Phase("Save", 0, "Saving for offline");
      try {
        await Store.Put({ Version: Manifest.Version, Sha256: Manifest.Sha256, Issued: Manifest.Issued, Bytes: Buffer.buffer, At: Now() });
        Log("saved for offline", Manifest.Version);
      } catch (Failure) {
        Log("could not save", Failure && Failure.message);
      }
      Phase("Save", 1, "Saved");
      return { Bytes: Buffer, Version: Manifest.Version, Origin: "Network" };
    };

    return { Run: Run, FetchManifest: FetchManifest };
  };

  return {
    Create: Create,
    Database: Database,
    LaunchError: LaunchError,
    ParseVersion: ParseVersion,
    CompareVersions: CompareVersions,
    HexOf: HexOf,
    BytesOfBase64: BytesOfBase64
  };
})();

if (typeof module !== "undefined") module.exports = Backend;
