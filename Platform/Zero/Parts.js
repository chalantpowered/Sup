const Parts = (function () {
  const H = Dom.Make;
  const Palette = ["👍", "❤️", "😂", "🔥", "🎉", "😮"];

  const Plain = function (Text) {
    const Said = String(Text || "");
    if (!Said) return "Something Failed";
    if (/permission|insufficient|unauthenticated|PERMISSION_DENIED/i.test(Said)) return "You Can't Do That";
    if (/unavailable|offline|network|failed to fetch|deadline/i.test(Said)) return "No Connection. Try Again.";
    if (/firebase|firestore|googleapis|gstatic|unifi|backend|project|emulator|auth\//i.test(Said)) return "Something Failed";
    return Said;
  };

  const Say = function (Ctx, Problem) {
    if (Ctx.Fail) Ctx.Fail(Problem);
    else Ctx.Say(Plain(Problem && (Problem.message || Problem.Code || Problem.code)));
  };

  const Try = async function (Ctx, Work, After) {
    try {
      const Result = await Work();
      if (After) await After(Result);
      return Result;
    } catch (Problem) {
      Say(Ctx, Problem);
      return undefined;
    }
  };

  const Who = function (Ctx, Uid, Plain) {
    const Span = H("span", { Class: "Who", Text: Uid ? Uid.slice(0, 6) : "?" });
    if (!Uid) return Span;
    if (!Ctx.People[Uid]) Ctx.People[Uid] = Ctx.Cloud.Person(Uid).catch(function () { return null; });
    Ctx.People[Uid].then(function (Found) {
      if (Found) Span.textContent = Plain ? Found.Name : Found.Name + " (@" + Found.Handle + ")";
    });
    return Span;
  };

  const Reactions = function (Ctx, Path, Data, Refresh) {
    const Row = H("span", { Class: "Reactions" });
    const Seen = Data.Reactions || {};
    Object.keys(Seen).forEach(function (Key) {
      if (!Seen[Key].length) return;
      const Mine = Seen[Key].indexOf(Ctx.Me) !== -1;
      Row.appendChild(H("button", { Class: Mine ? "Mine" : "", Text: Key + " " + Seen[Key].length, Click: function () { Try(Ctx, function () { return Ctx.Cloud.React(Path, Key); }, Refresh); } }));
    });
    Palette.forEach(function (Emoji) {
      if (Seen[Emoji] && Seen[Emoji].length) return;
      Row.appendChild(H("button", { Class: "Add", Text: Emoji, Click: function () { Try(Ctx, function () { return Ctx.Cloud.React(Path, Emoji); }, Refresh); } }));
    });
    return Row;
  };

  const Size = function (Bytes) {
    if (Bytes < 1024) return Bytes + " B";
    if (Bytes < 1048576) return Math.round(Bytes / 1024) + " KB";
    return (Bytes / 1048576).toFixed(1) + " MB";
  };

  const Shown = /^image\/(jpeg|png|gif|webp)$/;

  const Save = function (Url, Name) {
    const Link = H("a", { Href: Url, Download: Name || "File" });
    document.body.appendChild(Link);
    Link.click();
    document.body.removeChild(Link);
  };

  const Fetch = function (Ctx, Id) {
    return Ctx.Cloud.Download(Id).then(function (Got) {
      if (!Got) throw new Error("File Unavailable");
      return Got;
    });
  };

  const Viewer = function () {
    const Element = H("div", { Class: "Viewer Look2" });
    const Shut = function () { Element.className = "Viewer Look2"; };
    const Open = function (Url, Name) {
      Dom.Fill(Element,
        H("img", { Class: "Shot", Src: Url, Alt: Name || "Picture" }),
        H("div", { Class: "Veil" },
          H("div", { Class: "Row" },
            H("div", { Class: "Whose Grow" }, H("div", { Class: "Big Words Cut", Text: Name || "Picture" })),
            H("button", { Class: "Round", Type: "button", AriaLabel: "Save", Html: Icons.Save, Click: function () { Save(Url, Name); } }),
            H("button", { Class: "Round", Type: "button", AriaLabel: "Close", Html: Icons.Close, Click: Shut }))));
      Element.className = "Viewer Look2 Open";
    };
    Element.addEventListener("click", function (Event) { if (Event.target === Element) Shut(); });
    Element.addEventListener("keydown", function (Event) { if (Event.key === "Escape") Shut(); });
    return { Element: Element, Open: Open, Shut: Shut, Showing: function () { return Element.className.indexOf("Open") !== -1; } };
  };

  let Shared = null;

  const Look = function (Url, Name) {
    if (!Shared) {
      Shared = Viewer();
      document.body.appendChild(Shared.Element);
    }
    Shared.Open(Url, Name);
    return Shared;
  };

  const Files = function (Ctx, Ids, Show) {
    const Row = H("span", { Class: "Files" });
    (Ids || []).forEach(function (Id) {
      const Name = H("span", { Class: "Words Cut", Text: "File" });
      const Small = H("span", { Class: "Small" });
      const Card = H("button", { Class: "Doc", Type: "button", AriaLabel: "File" }, H("span", { Class: "Badge5", Html: Icons.File }), H("span", { Class: "Whose Grow" }, Name, Small), H("span", { Class: "Get2", Html: Icons.Save }));
      const Slot = H("span", { Class: "Slot4" }, Card);
      Row.appendChild(Slot);
      let Meta = null;
      Ctx.Cloud.Meta(Id).then(function (Found) {
        Meta = Found;
        if (!Found) {
          Name.textContent = "File Unavailable";
          Card.className = "Doc Gone3";
          return;
        }
        Name.textContent = Found.Name;
        Small.textContent = Size(Found.Size);
        if (!Shown.test(Found.Type)) return;
        const Pic = H("button", { Class: "Pic Wait2", Type: "button", AriaLabel: "Picture" });
        Dom.Fill(Slot, Pic);
        Snap(Ctx, Id).then(function (Url) {
          if (!Url) {
            Pic.className = "Pic Gone3";
            Pic.textContent = "Picture Unavailable";
            return;
          }
          Dom.Fill(Pic, H("img", { Src: Url, Alt: Found.Name }));
          Pic.className = "Pic";
          Pic.addEventListener("click", function () { if (Show) Show(Url, Found.Name); else Save(Url, Found.Name); });
        });
      }, function () { Name.textContent = "File Unavailable"; });
      Card.addEventListener("click", function () {
        Try(Ctx, async function () {
          const Got = await Fetch(Ctx, Id);
          const Url = URL.createObjectURL(new Blob([Got.Bytes], { type: Got.Type }));
          Save(Url, Got.Name || (Meta && Meta.Name));
          setTimeout(function () { URL.revokeObjectURL(Url); }, 60000);
        });
      });
    });
    return Row;
  };

  const Shrink = async function (Bytes, Type) {
    if (Type !== "image/jpeg" && Type !== "image/png" && Type !== "image/webp") return null;
    if (typeof createImageBitmap !== "function" || typeof document === "undefined") return null;
    const Picture = await createImageBitmap(new Blob([Bytes], { type: Type }));
    const Scale = Math.min(1, Shrink.Most / Math.max(Picture.width, Picture.height));
    if (Scale === 1 && Bytes.length <= Shrink.Keep) {
      if (Picture.close) Picture.close();
      return null;
    }
    const Canvas = document.createElement("canvas");
    Canvas.width = Math.max(1, Math.round(Picture.width * Scale));
    Canvas.height = Math.max(1, Math.round(Picture.height * Scale));
    const Pen = Canvas.getContext("2d");
    Pen.fillStyle = "#fff";
    Pen.fillRect(0, 0, Canvas.width, Canvas.height);
    Pen.drawImage(Picture, 0, 0, Canvas.width, Canvas.height);
    if (Picture.close) Picture.close();
    const Made = await new Promise(function (Done) { Canvas.toBlob(Done, "image/jpeg", Shrink.Quality); });
    if (!Made) return null;
    const Out = new Uint8Array(await Made.arrayBuffer());
    return Out.length < Bytes.length ? Out : null;
  };
  Shrink.Most = 1600;
  Shrink.Keep = 500000;
  Shrink.Quality = 0.82;

  const Attach = function (Ctx, Scope) {
    const Input = H("input", { Type: "file", Multiple: true });
    const Strip = H("div", { Class: "Fold Shut Tray2" }, H("div", { Class: "Inner Chips3" }));
    const List = [];
    const Limits = Model.Limits;
    const Draw = function () {
      Dom.Fill(Strip.firstChild, List.map(function (File, Index) {
        return H("span", { Class: "Chip3" },
          H("span", { Class: "Glyph3", Html: /^image\//.test(File.type || "") ? Icons.Picture : Icons.File }),
          H("span", { Class: "Words Cut", Text: File.name || "Picture" }),
          H("span", { Class: "Small", Text: Size(File.size || 0) }),
          H("button", { Class: "Tiny", Type: "button", AriaLabel: "Remove " + (File.name || "Picture"), Html: Icons.Close, Click: function () { List.splice(Index, 1); Draw(); } }));
      }));
      Strip.className = List.length ? "Fold Tray2" : "Fold Shut Tray2";
    };
    const Clean = function () {
      try {
        Input.value = "";
      } catch (Problem) {}
    };
    const Add = function (Given) {
      Array.from(Given || []).forEach(function (File) {
        if (List.length >= Limits.Files) return Ctx.Fail("Files");
        if (!File.size) return Ctx.Fail("Hollow");
        if (File.size > Limits.File && !/^image\/(jpeg|png|webp)$/.test(File.type || "")) return Ctx.Fail("Heavy");
        List.push(File);
      });
      Clean();
      Draw();
    };
    Input.addEventListener("change", function () { Add(Input.files); });
    const Take = async function (Step) {
      const Ids = [];
      const Chosen = List.slice();
      for (let Index = 0; Index < Chosen.length; Index++) {
        const File = Chosen[Index];
        if (Step) Step(Index, Chosen.length);
        let Bytes = new Uint8Array(await File.arrayBuffer());
        let Name = File.name || "Picture";
        let Type = File.type || "application/octet-stream";
        const Real = Guard.Sniff(Bytes);
        if (Real) {
          const Small = await Shrink(Bytes, Real).catch(function () { return null; });
          if (Small) {
            Bytes = Small;
            Name = Name.replace(/\.[A-Za-z0-9]{1,5}$/, "") + ".jpg";
          }
          const Hash = typeof createImageBitmap === "function" ? await Guard.Fingerprint(new Blob([Bytes])).catch(function () { return null; }) : null;
          Type = (await Ctx.Cloud.Screen(Bytes, Hash)).Type || Real;
        } else if (Shown.test(Type)) Type = "application/octet-stream";
        if (Bytes.length > Limits.File) throw new Error(Name + " Is Over 4 MB");
        Ids.push(await Ctx.Cloud.Upload(Name, Type, Bytes, Scope));
      }
      return Ids;
    };
    const Clear = function () {
      List.length = 0;
      Clean();
      Draw();
    };
    return { Element: Input, Strip: Strip, Add: Add, Take: Take, Clear: Clear, Count: function () { return List.length; } };
  };

  const Back = function (Work) {
    return H("button", { Class: "Square Back5", Type: "button", AriaLabel: "Back", Html: Icons.Back, Click: Work });
  };

  const Touch = function () {
    return typeof matchMedia === "function" && matchMedia("(hover: none) and (pointer: coarse)").matches;
  };

  const Lane = async function (Ctx, Id, Data) {
    if (!Ctx.Arx || !Data || Data.Kind === "Team") return null;
    const Key = typeof Data.Live === "string" && /^[A-Za-z0-9]{20}$/.test(Data.Live) ? Data.Live : await Ctx.Cloud.Room(Id);
    return Ctx.Arx.Join(Key);
  };

  const Feed = function (Ctx, Place, Options) {
    const Settings = Options || {};
    const Stops = [];
    const Open = new Set();
    let Replying = null;
    let Editing = null;
    let Rows = [];
    const List = H("div", { Class: "List" });
    const Note = H("div", { Class: "Replying" });
    const Box = H("textarea", { Placeholder: Settings.Hint || "Message", MaxLength: Place.Limit });
    const File = Attach(Ctx, Settings.Scope || "Public");
    const Root = H("div", { Class: "Feed" }, List);

    const Stop = function () {
      Stops.splice(0).forEach(function (Work) { Work(); });
    };

    const Draw = function () {
      Stops.splice(0).forEach(function (Work) { Work(); });
      Dom.Clear(List);
      Rows.slice().reverse().forEach(function (Row) {
        const Data = Row.Data;
        const Path = Place.Messages + "/" + Row.Id;
        const Item = H("div", { Class: "Item" });
        Item.appendChild(H("div", { Class: "Head" }, Who(Ctx, Data.Author), " ", Dom.Time(Data.At), Data.Edited ? " (edited)" : ""));
        if (Data.Reply) {
          const Target = Rows.find(function (Other) { return Other.Id === Data.Reply; });
          Item.appendChild(H("div", { Class: "Quote", Text: "↪ " + (Target ? (Target.Data.Deleted ? "(deleted)" : Dom.Short(Target.Data.Text, 60)) : "earlier message") }));
        }
        if (Data.Deleted) {
          Item.appendChild(H("div", { Class: "Gone", Text: "(deleted)" }));
        } else {
          if (Editing === Row.Id) {
            const Field = H("textarea", { Value: Data.Text, MaxLength: Place.Limit });
            Item.appendChild(Field);
            Item.appendChild(H("button", { Text: "Save", Click: function () { Try(Ctx, function () { return Ctx.Cloud.Edit(Path, Field.value, Place.Limit); }, function () { Editing = null; return Refresh(); }); } }));
            Item.appendChild(H("button", { Text: "Cancel", Click: function () { Editing = null; Draw(); } }));
          } else {
            Item.appendChild(H("div", { Class: "Text", Text: Data.Text }));
          }
          Item.appendChild(Files(Ctx, Data.Files));
          Item.appendChild(Reactions(Ctx, Path, Data, Refresh));
          Item.appendChild(H("button", { Text: "Reply", Click: function () { Replying = Row.Id; Note.textContent = "Replying to " + Dom.Short(Data.Text, 40); Box.focus && Box.focus(); } }));
          if (Data.Author === Ctx.Me) {
            Item.appendChild(H("button", { Text: "Edit", Click: function () { Editing = Row.Id; Draw(); } }));
          }
          if (Data.Author === Ctx.Me || Settings.Moderate) {
            Item.appendChild(H("button", { Text: "Delete", Click: function () { Try(Ctx, function () { return Ctx.Cloud.Erase(Path); }, Refresh); } }));
          }
          if (Settings.Comments) {
            Item.appendChild(H("button", { Text: Open.has(Row.Id) ? "Hide comments" : "Comments", Click: function () { if (Open.has(Row.Id)) Open.delete(Row.Id); else Open.add(Row.Id); Draw(); } }));
            if (Open.has(Row.Id)) {
              const Inner = Feed(Ctx, Ctx.Cloud.Places.Comments(Path), { Scope: Settings.Scope, Hint: "Comment" });
              Stops.push(Inner.Stop);
              Item.appendChild(Inner.Element);
            }
          }
        }
        List.appendChild(Item);
      });
    };

    const Refresh = function () {
      return Ctx.Cloud.Messages(Place).then(function (Found) { Rows = Found; Draw(); });
    };

    const Send = function () {
      return Try(Ctx, async function () {
        const Ids = await File.Take();
        await Ctx.Cloud.Send(Place, Box.value, { Files: Ids, Reply: Replying });
      }, function () {
        Box.value = "";
        Replying = null;
        Note.textContent = "";
        File.Clear();
        return Refresh();
      });
    };

    Root.appendChild(Note);
    Root.appendChild(Box);
    Root.appendChild(File.Element);
    Root.appendChild(File.Strip);
    Root.appendChild(H("button", { Text: "Send", Click: Send }));
    const Unwatch = Ctx.Cloud.Listen(Place, 50, function (Found) { Rows = Found; Draw(); }, function (Problem) { Say(Ctx, Problem); });
    return { Element: Root, Stop: function () { Stop(); if (Unwatch) Unwatch(); }, Refresh: Refresh, Send: Send, Box: Box };
  };

  const Section = function (Title) {
    const Root = H("section", { Class: "Section" });
    if (Title) Root.appendChild(H("h2", { Text: Title }));
    for (let Index = 1; Index < arguments.length; Index++) {
      if (arguments[Index]) Root.appendChild(arguments[Index]);
    }
    return Root;
  };

  const Field = function (Label, Props) {
    const Given = Object.assign({}, Props);
    const Tag = Given.Tag || "input";
    const Bare = Given.Bare;
    delete Given.Tag;
    delete Given.Bare;
    if (Bare) {
      Given.Placeholder = Label;
      Given.AriaLabel = Label;
      const Alone = H(Tag, Given);
      return { Element: H("label", { Class: "Field" }, Alone), Input: Alone };
    }
    const Input = H(Tag, Given);
    return { Element: H("label", { Class: "Field" }, H("span", { Class: "Cap", Text: Label }), Input), Input: Input };
  };

  const Hue = function (Text) {
    let Sum = 0;
    String(Text || "").split("").forEach(function (Letter) { Sum += Letter.charCodeAt(0); });
    return Sum % 5;
  };

  const Initials = function (Name) {
    return String(Name || "?").trim().split(/\s+/).slice(0, 2).map(function (Word) { return Word.charAt(0).toUpperCase(); }).join("");
  };

  const Glyphs = ["😀", "😎", "🤠", "🥳", "😺", "🐶", "🦊", "🐼", "🐸", "🐙", "🦄", "🐝", "🌵", "🍄", "🌈", "🔥", "⚡", "🌙", "⭐", "🍕", "🍩", "🍓", "🥑", "🎧", "🎮", "🎨", "🚀", "🛹", "🏀", "🎸", "👾", "🤖", "👻", "💎", "🌊", "🍀"];

  const Glyph = function (Seed, Chosen) {
    if (Chosen) return Chosen;
    let Sum = 0;
    String(Seed || "").split("").forEach(function (Letter, Index) { Sum += Letter.charCodeAt(0) * (Index + 1); });
    return Glyphs[Sum % Glyphs.length];
  };

  const Snaps = {};

  const Photo = function (Value) {
    return typeof Value === "string" && /^[A-Za-z0-9]{20}$/.test(Value);
  };

  const Snap = function (Ctx, Id) {
    if (!Snaps[Id]) {
      Snaps[Id] = Ctx.Cloud.Download(Id).then(function (Got) {
        if (!Got || typeof URL === "undefined" || !URL.createObjectURL) return null;
        return URL.createObjectURL(new Blob([Got.Bytes], { type: Got.Type }));
      }).catch(function () { return null; });
    }
    return Snaps[Id];
  };

  const Paint = function (Ctx, Span, Seed, Avatar) {
    if (!Photo(Avatar)) {
      Span.textContent = Glyph(Seed, Avatar);
      return;
    }
    Snap(Ctx, Avatar).then(function (Url) {
      if (!Url) return;
      Dom.Fill(Span, H("img", { Src: Url, Alt: "" }));
      Span.className = Span.className.replace(" Shot2", "") + " Shot2";
    });
  };

  const Face = function (Ctx, Uid, Big) {
    const Span = H("span", { Class: "Face Hue" + Hue(Uid) + (Big ? " Big" : ""), Text: Glyph(Uid) });
    if (!Uid) return Span;
    if (!Ctx.People[Uid]) Ctx.People[Uid] = Ctx.Cloud.Person(Uid).catch(function () { return null; });
    Ctx.People[Uid].then(function (Found) { if (Found) Paint(Ctx, Span, Uid, Found.Avatar); });
    return Span;
  };

  const Room = function (Ctx, Id, Data) {
    const Uid = Data.Kind === "Direct" ? Data.Members.find(function (Each) { return Each !== Ctx.Me; }) : null;
    if (Uid) return Face(Ctx, Uid);
    if (Data.Kind === "Team") return H("span", { Class: "Face Team8", Html: Icons.Mark });
    const Span = H("span", { Class: "Face Hue" + Hue(Id), Text: Glyph(Id, Photo(Data.Emoji) ? null : Data.Emoji) });
    Paint(Ctx, Span, Id, Data.Emoji);
    return Span;
  };

  const Chooser = function (Current, Choose) {
    const Grid = H("div", { Class: "Inner Glyphs" });
    const Fold = H("div", { Class: "Fold Shut" }, Grid);
    const Draw = function (Now) {
      Dom.Fill(Grid, Glyphs.map(function (Each) {
        return H("button", { Class: "Glyph" + (Each === Now ? " On" : ""), Type: "button", Text: Each, AriaLabel: "Emoji " + Each, Click: function () { Draw(Each); Choose(Each); } });
      }));
    };
    Draw(Current);
    return { Element: Fold, Toggle: function () { Fold.className = Fold.className === "Fold Shut" ? "Fold" : "Fold Shut"; return Fold.className === "Fold"; }, Draw: Draw };
  };

  const Glide = function (Body, Speed) {
    const Aim = { To: 0, On: false, Speed: Speed || 1, Catch: 0.24 };
    const Step = function () {
      const Gap = Aim.To - Body.scrollTop;
      if (Math.abs(Gap) < 0.5) {
        Body.scrollTop = Aim.To;
        Aim.On = false;
        return;
      }
      Body.scrollTop = Body.scrollTop + Gap * Aim.Catch;
      requestAnimationFrame(Step);
    };
    Body.addEventListener("wheel", function (Event) {
      if (typeof requestAnimationFrame === "undefined") return;
      if (Event.preventDefault) Event.preventDefault();
      const Most = Math.max(0, Body.scrollHeight - Body.clientHeight);
      const Base = Aim.On ? Aim.To : Body.scrollTop;
      const Lines = Event.deltaMode === 1 ? 16 : Event.deltaMode === 2 ? Body.clientHeight : 1;
      Aim.To = Math.min(Most, Math.max(0, Base + (Event.deltaY || 0) * Lines * Aim.Speed));
      if (!Aim.On) {
        Aim.On = true;
        requestAnimationFrame(Step);
      }
    });
  };

  return { Plain: Plain, Glide: Glide, Hue: Hue, Initials: Initials, Glyphs: Glyphs, Glyph: Glyph, Photo: Photo, Paint: Paint, Snap: Snap, Face: Face, Room: Room, Lane: Lane, Back: Back, Touch: Touch, Chooser: Chooser, Say: Say, Try: Try, Who: Who, Reactions: Reactions, Files: Files, Attach: Attach, Size: Size, Shrink: Shrink, Viewer: Viewer, Look: Look, Save: Save, Feed: Feed, Section: Section, Field: Field };
})();

if (typeof module !== "undefined") module.exports = Parts;
