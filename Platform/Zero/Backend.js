const Backend = (function () {
  const Fault = class extends Error {
    constructor(Code, Message) {
      super(Message);
      this.Code = Code;
    }
  };

  const Quiet = function () {};

  const Hex = function (Bytes) {
    return Array.from(new Uint8Array(Bytes), function (Byte) {
      return Byte.toString(16).padStart(2, "0");
    }).join("");
  };

  const Decode = function (Text) {
    const Binary = atob(Text);
    const Bytes = new Uint8Array(Binary.length);
    for (let Index = 0; Index < Binary.length; Index++) Bytes[Index] = Binary.charCodeAt(Index);
    return Bytes;
  };

  const Parse = function (Text) {
    const Match = /^(\d{2})\.(\d{2})\.(\d+)$/.exec(String(Text));
    return Match ? [Number(Match[1]), Number(Match[2]), Number(Match[3])] : null;
  };

  const Compare = function (Left, Right) {
    const A = Parse(Left);
    const B = Parse(Right);
    for (let Index = 0; Index < 3; Index++) {
      if (A[Index] !== B[Index]) return A[Index] < B[Index] ? -1 : 1;
    }
    return 0;
  };

  const Megabytes = function (Count) {
    return (Count / 1048576).toFixed(1);
  };

  const Cap = 262144;
  const Modes = ["Full", "Bar", "Skip"];
  const Reel = 12582912;
  const Clips = ["mp4", "webm"];
  const Kinds = { svg: "image/svg+xml", png: "image/png", webp: "image/webp", jpg: "image/jpeg", ico: "image/x-icon", mp4: "video/mp4", webm: "video/webm" };
  const Logos = ["svg", "png", "webp", "jpg"];
  const Icons = ["svg", "png", "webp", "ico"];

  const Malformed = function (What) {
    return new Fault("Format", What + " is malformed");
  };

  const Rejected = function (Response) {
    const Problem = new Fault("Status", "HTTP " + Response.status);
    Problem.Status = Response.status;
    return Problem;
  };

  const Classify = function (Causes) {
    if (!Causes.length) return "Silent";
    if (Causes.some(function (Item) { return Item.Code === "Signature"; })) return "Signature";
    if (Causes.some(function (Item) { return Item.Code === "Format"; })) return "Format";
    if (Causes.every(function (Item) { return Item.Code === "Status" && Item.Status === 404; })) return "Missing";
    if (Causes.some(function (Item) { return Item.Code === "Status" && (Item.Status === 403 || Item.Status === 429); })) return "Blocked";
    return "Silent";
  };

  const Kind = function (File) {
    return Kinds[String(File).split(".").pop().toLowerCase()] || null;
  };

  const Vet = function (Item, Allowed, Limit) {
    const Valid =
      Item &&
      typeof Item.File === "string" &&
      /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(Item.File) &&
      Allowed.indexOf(Item.File.split(".").pop().toLowerCase()) !== -1 &&
      Number.isInteger(Item.Size) &&
      Item.Size > 0 &&
      Item.Size <= (Limit || Cap) &&
      typeof Item.Sha256 === "string" &&
      /^[0-9a-f]{64}$/.test(Item.Sha256);
    if (!Valid) throw Malformed("A brand asset");
  };

  const Audit = function (Spec) {
    if (Spec === undefined || Spec === null) return;
    if (typeof Spec !== "object") throw Malformed("The brand");
    if (Spec.Title !== undefined && (typeof Spec.Title !== "string" || Spec.Title.length > 80)) throw Malformed("The brand title");
    if (Spec.Keep !== undefined && typeof Spec.Keep !== "boolean") throw Malformed("The brand keep flag");
    const Cover = Spec.Cover;
    if (Cover !== undefined) {
      if (!Cover || typeof Cover !== "object") throw Malformed("The brand cover");
      if (Cover.Mode !== undefined && Modes.indexOf(Cover.Mode) === -1) throw Malformed("The cover mode");
      if (Cover.Accent !== undefined && !/^#[0-9a-fA-F]{3,8}$/.test(String(Cover.Accent))) throw Malformed("The cover accent");
      for (const Name of ["Blank", "Appear", "Dim", "Hold", "Linger", "Tail", "Dissolve", "Floor"]) {
        if (Cover[Name] !== undefined && !(Number.isInteger(Cover[Name]) && Cover[Name] >= 0 && Cover[Name] <= 10000)) throw Malformed("The cover timing");
      }
      for (const Side of ["Left", "Note"]) {
        if (Cover[Side] !== undefined && (typeof Cover[Side] !== "string" || Cover[Side].length > 120)) throw Malformed("The cover text");
      }
    }
    if (Spec.Logo !== undefined) Vet(Spec.Logo, Logos);
    if (Spec.Favicon !== undefined) Vet(Spec.Favicon, Icons);
    if (Spec.Intro !== undefined) {
      const Intro = Spec.Intro;
      if (!Intro || typeof Intro !== "object") throw Malformed("The intro");
      if (Intro.Play !== undefined && Intro.Play !== "Update") throw Malformed("The intro flag");
      if (Intro.Play !== undefined && Intro.Video === undefined) throw Malformed("The intro flag, which needs a video");
      if (Intro.Video !== undefined) Vet(Intro.Video, Clips, Reel);
    }
  };

  const Slot = function (Spec, Name) {
    return Name === "Video" ? Spec.Intro && Spec.Intro.Video : Spec[Name];
  };

  const Names = ["Logo", "Favicon", "Video"];

  const Database = function (Settings) {
    const Open = function () {
      return new Promise(function (Resolve, Reject) {
        const Opening = indexedDB.open(Settings.Store.Database, 1);
        Opening.onupgradeneeded = function () {
          Opening.result.createObjectStore(Settings.Store.Table);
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
        const Transaction = Handle.transaction(Settings.Store.Table, Mode);
        const Result = Work(Transaction.objectStore(Settings.Store.Table));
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
      Get: function (Name) {
        return Transact("readonly", function (Store) {
          return Store.get(Name);
        });
      },
      Put: function (Name, Value) {
        return Transact("readwrite", function (Store) {
          return Store.put(Value, Name);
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
    const Skin = Options.Skin || Quiet;
    const Packed = Options.Baseline || function () { return null; };

    let Target = "";
    let Busy = false;

    const Phase = function (Name, Share, Text) {
      const Span = Settings.Phases[Name];
      const Clamped = Math.min(1, Math.max(0, Share));
      Report({ Phase: Name, Fraction: Span[0] + (Span[1] - Span[0]) * Clamped, Text: Text, Version: Target, Updating: Busy });
    };

    const Locate = function (Source, Path) {
      const Filled = Source.Template
        .replace("{Repo}", function () { return Settings.Source.Repo; })
        .replace("{Ref}", function () { return Settings.Source.Branch; })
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
          Reject(new Fault("Timeout", "No answer in " + Limit + " ms"));
        }, Limit);
      });
      try {
        return await Promise.race([Pending, Expired]);
      } finally {
        clearTimeout(Timer);
      }
    };

    const Backoff = function (Round) {
      return Sleep(Settings.Net.Backoff * Math.pow(2, Round - 1));
    };

    const Digest = async function (Bytes) {
      return Hex(await Subtle.digest("SHA-256", Bytes));
    };

    const Check = function (Manifest) {
      const Valid =
        Manifest &&
        Manifest.Product === Settings.Product &&
        Parse(Manifest.Version) !== null &&
        typeof Manifest.Path === "string" &&
        /^[A-Za-z0-9][A-Za-z0-9_\/.-]*$/.test(Manifest.Path) &&
        Manifest.Path.indexOf("..") === -1 &&
        Number.isInteger(Manifest.Size) &&
        Manifest.Size > 0 &&
        Manifest.Size <= Settings.Net.Limit &&
        typeof Manifest.Sha256 === "string" &&
        /^[0-9a-f]{64}$/.test(Manifest.Sha256);
      if (!Valid) throw new Fault("Format", "The release manifest is malformed");
      Audit(Manifest.Brand);
    };

    const Read = async function (Text) {
      const Envelope = JSON.parse(Text);
      if (typeof Envelope.Manifest !== "string" || typeof Envelope.Signature !== "string") {
        throw new Fault("Format", "The release manifest is malformed");
      }
      let Signed = false;
      for (const Public of [].concat(Settings.Source.Key)) {
        const Key = await Subtle.importKey("jwk", Public, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
        if (await Subtle.verify({ name: "ECDSA", hash: "SHA-256" }, Key, Decode(Envelope.Signature), new TextEncoder().encode(Envelope.Manifest))) {
          Signed = true;
          break;
        }
      }
      if (!Signed) throw new Fault("Signature", "The release manifest signature is not valid");
      const Manifest = JSON.parse(Envelope.Manifest);
      Check(Manifest);
      return Manifest;
    };

    const Find = async function (Rounds) {
      const Total = Rounds * Settings.Source.Hosts.length;
      const Causes = [];
      let Tried = 0;
      for (let Round = 0; Round < Rounds; Round++) {
        if (Round) await Backoff(Round);
        for (const Source of Settings.Source.Hosts) {
          Phase("Check", Tried / Total, "Checking for updates");
          Tried++;
          const Controller = new AbortController();
          try {
            const Response = await Within(
              Fetch(Locate(Source, Settings.Source.Manifest), { cache: "no-store", signal: Controller.signal }),
              Settings.Net.Check,
              Controller
            );
            if (!Response.ok) throw Rejected(Response);
            const Text = await Within(Response.text(), Settings.Net.Check, Controller);
            const Manifest = await Read(Text);
            Log("manifest", Source.Name, Manifest.Version, Manifest.Sha256.slice(0, 12));
            return Manifest;
          } catch (Failure) {
            Causes.push({ Source: Source.Name, Code: Failure.Code || "Network", Status: Failure.Status || 0, Message: Failure.message });
            Log("manifest failed", Source.Name, Failure.Code || "", Failure.message);
          }
        }
      }
      const Gone = new Fault("Unreachable", "No source answered with a valid manifest");
      Gone.Causes = Causes;
      throw Gone;
    };

    const Transfer = async function (Source, Manifest, Buffer, State, Ranged) {
      const Resume = Ranged && State.Offset > 0;
      const Controller = new AbortController();
      const Init = { cache: "no-store", signal: Controller.signal };
      if (Resume) Init.headers = { Range: "bytes=" + State.Offset + "-" };
      const Response = await Within(Fetch(Locate(Source, Manifest.Path), Init), Settings.Net.Connect, Controller);
      if (!Response.ok) throw Rejected(Response);
      if (Resume && Response.status === 206) {
        const Match = /^bytes (\d+)-/.exec(Response.headers.get("Content-Range") || "");
        if (!Match || Number(Match[1]) !== State.Offset) throw new Fault("Range", "The server resumed at the wrong byte");
        State.Resumed = true;
        Log("resumed", Source.Name, State.Offset);
      } else {
        State.Offset = 0;
      }
      const Reader = Response.body.getReader();
      for (;;) {
        const Step = await Within(Reader.read(), Settings.Net.Stall, Controller);
        if (Step.done) break;
        if (State.Offset + Step.value.length > Manifest.Size) {
          Controller.abort();
          throw new Fault("Oversized", "The download is larger than the manifest says");
        }
        Buffer.set(Step.value, State.Offset);
        State.Offset += Step.value.length;
        Phase("Download", State.Offset / Manifest.Size, "Downloading " + Megabytes(State.Offset) + " of " + Megabytes(Manifest.Size) + " MB");
      }
      if (State.Offset !== Manifest.Size) throw new Fault("Truncated", "The download ended early at " + State.Offset);
    };

    const Download = async function (Manifest, Ranged) {
      const Buffer = new Uint8Array(Manifest.Size);
      const State = { Offset: 0, Resumed: false };
      const Budget = Settings.Net.Rounds * Settings.Source.Hosts.length;
      for (let Attempt = 0; Attempt < Budget; Attempt++) {
        if (Attempt && Attempt % Settings.Source.Hosts.length === 0) await Backoff(Attempt / Settings.Source.Hosts.length);
        const Source = Settings.Source.Hosts[Attempt % Settings.Source.Hosts.length];
        try {
          await Transfer(Source, Manifest, Buffer, State, Ranged);
          return { Buffer: Buffer, Resumed: State.Resumed };
        } catch (Failure) {
          Log("download failed", Source.Name, Failure.Code || "", Failure.message, "at", State.Offset);
        }
      }
      throw new Fault("Unreachable", "No source delivered the release");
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
        throw new Fault("Integrity", "The download does not match its signed checksum");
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

    const Asset = async function (Manifest, Item, Wait) {
      const Path = Manifest.Path.slice(0, Manifest.Path.lastIndexOf("/")) + "/" + Item.File;
      for (const Source of Settings.Source.Hosts) {
        const Controller = new AbortController();
        try {
          const Response = await Within(Fetch(Locate(Source, Path), { cache: "no-store", signal: Controller.signal }), Settings.Net.Asset, Controller);
          if (!Response.ok) throw Rejected(Response);
          const Bytes = new Uint8Array(await Within(Response.arrayBuffer(), Wait || Settings.Net.Asset, Controller));
          if (Bytes.length !== Item.Size) throw new Fault("Size", "Wrong size");
          if ((await Digest(Bytes)) !== Item.Sha256) throw new Fault("Integrity", "Wrong checksum");
          return Bytes;
        } catch (Failure) {
          Log("asset failed", Source.Name, Item.File, Failure.Code || "", Failure.message);
        }
      }
      throw new Fault("Unreachable", "No source delivered " + Item.File);
    };

    const Restore = async function (Record) {
      if (!Record || !Record.Spec) return null;
      try {
        Audit(Record.Spec);
        const Look = { Spec: Record.Spec, Version: Record.Version || "", Logo: null, Favicon: null, Video: null };
        for (const Name of Names) {
          const Item = Slot(Record.Spec, Name);
          if (!Item) continue;
          const Bytes = Record[Name] ? new Uint8Array(Record[Name]) : null;
          if (Bytes && (await Digest(Bytes)) === Item.Sha256) Look[Name] = Bytes;
          else Log("saved brand asset dropped", Name);
        }
        return Look;
      } catch (Failure) {
        Log("saved brand unusable", Failure.message);
        return null;
      }
    };

    const Pack = function (Spec, Source, Version) {
      return { Spec: Spec, Version: Version, Logo: Source.Logo && Source.Logo.buffer, Favicon: Source.Favicon && Source.Favicon.buffer, Video: Source.Video && Source.Video.buffer };
    };

    const Dress = async function (Manifest, Look) {
      try {
        const Spec = Manifest.Brand || null;
        if (!Spec) {
          if (Look) {
            Skin(null);
            await Store.Put(Settings.Store.Brand, null);
            Log("brand removed");
          }
          return;
        }
        const Same = Look && JSON.stringify(Look.Spec) === JSON.stringify(Spec) && Names.every(function (Name) { return !Slot(Spec, Name) || Look[Name]; });
        if (Same) {
          if (Look.Version !== Manifest.Version) await Store.Put(Settings.Store.Brand, Pack(Spec, Look, Manifest.Version));
          return;
        }
        const Next = { Spec: Spec, Version: Manifest.Version, Logo: null, Favicon: null, Video: null };
        let Whole = true;
        for (const Name of Names) {
          const Item = Slot(Spec, Name);
          if (!Item) continue;
          try {
            const Old = Look && Slot(Look.Spec, Name);
            if (Look && Look[Name] && Old && Old.Sha256 === Item.Sha256) Next[Name] = Look[Name];
            else Next[Name] = await Asset(Manifest, Item, Name === "Video" ? Settings.Net.Reel : Settings.Net.Asset);
          } catch (Failure) {
            Whole = false;
            Log("brand asset missing", Name, Failure.message);
          }
        }
        Skin(Next);
        if (Whole) {
          await Store.Put(Settings.Store.Brand, Pack(Spec, Next, Manifest.Version));
          Log("brand saved", Spec.Title || "");
        }
      } catch (Failure) {
        Log("brand failed", Failure && Failure.message);
      }
    };

    const Seed = async function () {
      const Held = Packed();
      if (!Held) return null;
      try {
        const Manifest = await Read(Held.Envelope);
        if (Held.Bytes.length !== Manifest.Size || (await Digest(Held.Bytes)) !== Manifest.Sha256) throw new Fault("Integrity", "The shipped build does not match its signature");
        const Record = {
          Version: Manifest.Version,
          Sha256: Manifest.Sha256,
          Issued: Manifest.Issued,
          Bytes: Held.Bytes.buffer.slice(Held.Bytes.byteOffset, Held.Bytes.byteOffset + Held.Bytes.length),
          At: Now()
        };
        try {
          await Store.Put(Settings.Store.Build, Record);
        } catch (Failure) {
          Log("could not save the shipped build", Failure && Failure.message);
        }
        Log("seeded", Manifest.Version);
        return Record;
      } catch (Failure) {
        Log("shipped build unusable", Failure && Failure.message);
        return null;
      }
    };

    const Upgrade = async function (Saved) {
      if (!Saved) return Seed();
      const Held = Packed();
      if (!Held) return Saved;
      try {
        const Manifest = await Read(Held.Envelope);
        if (Compare(Manifest.Version, Saved.Version) <= 0) return Saved;
      } catch (Failure) {
        return Saved;
      }
      Log("shipped build is newer than the saved copy", Saved.Version);
      return (await Seed()) || Saved;
    };

    const Local = async function () {
      let Saved = null;
      try {
        Saved = (await Store.Get(Settings.Store.Build)) || null;
      } catch (Failure) {
        Log("saved copy unreadable", Failure && Failure.message);
      }
      if (Saved && !(Saved.Bytes && Parse(Saved.Version) && /^[0-9a-f]{64}$/.test(Saved.Sha256 || ""))) Saved = null;
      if (Saved) {
        const Up = await Upgrade(Saved);
        if (Up !== Saved) return { Bytes: new Uint8Array(Up.Bytes), Version: Up.Version, Origin: "Baseline" };
      }
      if (Saved && (await Intact(Saved))) return { Bytes: new Uint8Array(Saved.Bytes), Version: Saved.Version, Origin: "Local" };
      const Fresh = await Seed();
      if (Fresh) return { Bytes: new Uint8Array(Fresh.Bytes), Version: Fresh.Version, Origin: "Baseline" };
      const Nothing = new Fault(Saved ? "Corrupt" : "Offline", "Nothing local to open");
      Nothing.Causes = [];
      Nothing.Why = "Silent";
      throw Nothing;
    };

    const Run = async function () {
      let Look = null;
      try {
        Look = await Restore(await Store.Get(Settings.Store.Brand));
      } catch (Failure) {
        Log("saved brand unreadable", Failure && Failure.message);
      }
      if (Look) Skin(Look, true);
      let Saved = null;
      try {
        Saved = (await Store.Get(Settings.Store.Build)) || null;
      } catch (Failure) {
        Log("saved copy unreadable", Failure && Failure.message);
      }
      if (Saved && !(Saved.Bytes && Parse(Saved.Version) && /^[0-9a-f]{64}$/.test(Saved.Sha256 || ""))) Saved = null;
      Saved = await Upgrade(Saved);
      Log("saved", Saved ? Saved.Version : "none");
      if (Saved) Target = Saved.Version;
      Phase("Check", 0, "Checking for updates");

      let Manifest = null;
      let Causes = [];
      try {
        Manifest = await Find(Saved ? 1 : Settings.Net.Rounds);
      } catch (Failure) {
        Causes = Failure.Causes || [];
        Log("no manifest", Failure.message);
      }
      if (Manifest && Saved && Compare(Manifest.Version, Saved.Version) < 0) {
        Log("older manifest ignored", Manifest.Version, "<", Saved.Version);
        Manifest = null;
      }

      if (!Manifest) {
        if (Saved && (await Intact(Saved))) {
          return { Bytes: new Uint8Array(Saved.Bytes), Version: Saved.Version, Origin: "Offline" };
        }
        const Nothing = new Fault(Saved ? "Corrupt" : "Offline", "Nothing to open");
        Nothing.Causes = Causes;
        Nothing.Why = Classify(Causes);
        throw Nothing;
      }

      const Dressing = Dress(Manifest, Look);

      if (Saved && Saved.Sha256 === Manifest.Sha256 && (await Intact(Saved))) {
        await Dressing;
        return { Bytes: new Uint8Array(Saved.Bytes), Version: Saved.Version, Origin: "Cache" };
      }

      let Buffer = null;
      Busy = true;
      try {
        Buffer = await Acquire(Manifest);
      } catch (Failure) {
        Log("new release failed", Manifest.Version, Failure.Code || "", Failure.message);
        Busy = false;
        if (Saved && Saved.Sha256 !== Manifest.Sha256 && (await Intact(Saved))) {
          Target = Saved.Version;
          await Dressing;
          return { Bytes: new Uint8Array(Saved.Bytes), Version: Saved.Version, Origin: "Fallback" };
        }
        throw Failure;
      }
      Phase("Save", 0, "Saving for offline");
      try {
        await Store.Put(Settings.Store.Build, { Version: Manifest.Version, Sha256: Manifest.Sha256, Issued: Manifest.Issued, Bytes: Buffer.buffer, At: Now() });
        Log("saved for offline", Manifest.Version);
      } catch (Failure) {
        Log("could not save", Failure && Failure.message);
      }
      Target = Manifest.Version;
      Busy = false;
      Phase("Save", 1, "Saved");
      await Dressing;
      return { Bytes: Buffer, Version: Manifest.Version, Origin: "Network" };
    };

    return { Run: Run, Local: Local, Find: Find };
  };

  return {
    Create: Create,
    Database: Database,
    Fault: Fault,
    Audit: Audit,
    Reel: Reel,
    Classify: Classify,
    Kind: Kind,
    Cap: Cap,
    Parse: Parse,
    Compare: Compare,
    Hex: Hex,
    Decode: Decode
  };
})();

if (typeof module !== "undefined") module.exports = Backend;
