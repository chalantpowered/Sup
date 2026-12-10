const Sups = (function () {
  const H = Dom.Make;

  const Ago = function (Value, Now) {
    const Time = new Date(Value).getTime();
    const Gap = Math.max(0, (Now || Date.now()) - (Number.isFinite(Time) ? Time : 0));
    if (Gap < 60000) return "Now";
    if (Gap < 3600000) return Math.floor(Gap / 60000) + "m";
    if (Gap < 86400000) return Math.floor(Gap / 3600000) + "h";
    return Math.floor(Gap / 86400000) + "d";
  };
  const Longest = [640, 480, 360];
  const Quality = [0.7, 0.55, 0.4];
  const Budget = 240000;

  const Fingerprint = async function (Base64) {
    if (typeof createImageBitmap !== "function" || typeof Guard === "undefined" || typeof atob !== "function") return null;
    try {
      const Text = atob(Base64);
      const Bytes = new Uint8Array(Text.length);
      for (let Index = 0; Index < Text.length; Index++) Bytes[Index] = Text.charCodeAt(Index);
      return await Guard.Fingerprint(new Blob([Bytes], { type: "image/jpeg" }));
    } catch (Problem) {
      return null;
    }
  };

  const Url = function (Base64) {
    return "data:image/jpeg;base64," + Base64;
  };

  const Ratio = 9 / 16;
  const Shades = ["#ffffff", "#ff4d4d", "#ffb020", "#25D366", "#2f6bff", "#8a5cff"];
  const Thin = 0.012;
  const Fine = 0.055;

  const Paint = function (Brush, Width, Height, Marks) {
    (Marks.Strokes || []).forEach(function (Stroke) {
      if (!Stroke.Points.length) return;
      Brush.strokeStyle = Stroke.Color;
      Brush.lineWidth = Stroke.Size * Width;
      Brush.lineCap = "round";
      Brush.lineJoin = "round";
      Brush.beginPath();
      Brush.moveTo(Stroke.Points[0][0] * Width, Stroke.Points[0][1] * Height);
      Stroke.Points.forEach(function (Point) { Brush.lineTo(Point[0] * Width, Point[1] * Height); });
      Brush.stroke();
    });
    (Marks.Texts || []).forEach(function (Note) {
      if (!Note.Text) return;
      const Size = Math.round(Width * Fine);
      const Band = Math.round(Size * 1.7);
      Brush.fillStyle = "rgba(0, 0, 0, .55)";
      Brush.fillRect(0, Note.Y * Height - Band / 2, Width, Band);
      Brush.fillStyle = "#fff";
      Brush.font = "700 " + Size + "px Geist, -apple-system, system-ui, sans-serif";
      Brush.textAlign = "center";
      Brush.textBaseline = "middle";
      Brush.fillText(Note.Text, Width / 2, Note.Y * Height, Width * 0.92);
    });
  };

  const Encode = function (Source, Width, Height, Canvas, Mirror, Mark) {
    for (const Side of Longest) {
      const Scale = Math.min(1, Side / Math.max(Width, Height));
      Canvas.width = Math.round(Width * Scale);
      Canvas.height = Math.round(Height * Scale);
      const Pen = Canvas.getContext("2d");
      Pen.setTransform(Mirror === false ? 1 : -1, 0, 0, 1, Mirror === false ? 0 : Canvas.width, 0);
      Pen.drawImage(Source, 0, 0, Canvas.width, Canvas.height);
      Pen.setTransform(1, 0, 0, 1, 0, 0);
      if (Mark) Mark(Pen, Canvas.width, Canvas.height);
      for (const Level of Quality) {
        const Base64 = Canvas.toDataURL("image/jpeg", Level).split(",")[1];
        if (Base64.length <= Budget) return Base64;
      }
    }
    throw new Error("That picture is too big to send");
  };

  const Gear = {
    Open: async function (Facing) {
      if (typeof navigator === "undefined" || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("This browser has no camera");
      const Stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: Facing || "user", width: { ideal: 960 }, height: { ideal: 1280 } }, audio: false });
      const Video = H("video", { Class: Facing === "environment" ? "Lens Back" : "Lens", Autoplay: true, Muted: true, PlaysInline: true });
      const Track = Stream.getVideoTracks()[0];
      Video.srcObject = Stream;
      Video.muted = true;
      await Video.play();
      return {
        Video: Video,
        Facing: Facing || "user",
        Torch: async function (On) {
          try { await Track.applyConstraints({ advanced: [{ torch: On }] }); } catch (Problem) {}
        },
        Stop: function () { Stream.getTracks().forEach(function (Each) { Each.stop(); }); }
      };
    },
    Shoot: async function (Session) {
      const Video = Session.Video;
      const Wide = Video.videoWidth;
      const High = Video.videoHeight;
      let Take = Wide;
      let Rise = High;
      if (Wide / High > Ratio) Take = Math.round(High * Ratio);
      else Rise = Math.round(Wide / Ratio);
      const Cap = Math.min(1, 1280 / Math.max(Take, Rise));
      const Canvas = document.createElement("canvas");
      Canvas.width = Math.round(Take * Cap);
      Canvas.height = Math.round(Rise * Cap);
      const Brush = Canvas.getContext("2d");
      if (Session.Facing !== "environment") Brush.setTransform(-1, 0, 0, 1, Canvas.width, 0);
      Brush.drawImage(Video, Math.round((Wide - Take) / 2), Math.round((High - Rise) / 2), Take, Rise, 0, 0, Canvas.width, Canvas.height);
      Brush.setTransform(1, 0, 0, 1, 0, 0);
      const Base64 = Encode(Canvas, Canvas.width, Canvas.height, document.createElement("canvas"), false);
      return { Canvas: Canvas, Base64: Base64, Url: Url(Base64) };
    },
    Load: async function (File) {
      const Picture = await createImageBitmap(File);
      return Encode(Picture, Picture.width, Picture.height, document.createElement("canvas"), false);
    },
    Compose: async function (Shot, Marks) {
      return Encode(Shot.Canvas, Shot.Canvas.width, Shot.Canvas.height, document.createElement("canvas"), false, function (Brush, Width, Height) { Paint(Brush, Width, Height, Marks); });
    }
  };

  const Show = function (Ctx, Viewer, Seen, Shut, Reply) {
    Dom.Fill(Viewer,
      H("img", { Class: "Shot", Src: Url(Seen.Image), Alt: "Sup" }),
      H("div", { Class: "Veil" },
        H("div", { Class: "Row" }, Parts.Face(Ctx, Seen.Author, true), H("div", { Class: "Whose" }, H("div", { Class: "Big" }, Parts.Who(Ctx, Seen.Author, true)), H("div", { Class: "Small", Text: "Opens Once" })), H("button", { Class: "Round", Type: "button", AriaLabel: "Close", Html: Icons.Close, Click: Shut })),
        H("div", { Class: "Fill" }),
        Seen.Caption ? H("div", { Class: "Cap2", Text: Seen.Caption }) : null,
        Reply ? H("div", { Class: "Row Ends" }, H("button", { Class: "Pill Hot Big2 Answer9", Type: "button", Click: Reply }, H("span", { Text: "Reply" }), H("span", { Class: "Lens2", Html: Icons.Camera }))) : null));
    Viewer.className = "Viewer Open";
    if (Viewer.focus) Viewer.focus();
  };

  const Lens = function (Ctx, Options) {
    const Tools = Ctx.Gear || Gear;
    const Say = Parts.Say;
    const Preset = Options.Preset;
    const Quick = Boolean(Options.Done && Preset);
    const State = { Session: null, Shot: null, Chosen: {}, Busy: false, Facing: "user", Flash: false, Mode: "Off", Draw: false, Shade: 0, Strokes: [], Notes: [], History: [], Live: null, Drag: null };

    const Notice = H("div", { Class: "Notice" });
    const Screen = H("div", { Class: "Screen" });
    const Ink = H("canvas", { Class: "Ink", Width: 360, Height: 640 });
    const Layer = H("div", { Class: "Notes" });
    const Burst = H("div", { Class: "Burst" });
    const Blink = H("div", { Class: "Blink" });
    const Shutter = H("button", { Class: "Shutter", Type: "button", AriaLabel: "Take A Sup" }, H("span", { Class: "Ring" }));
    const Flip = H("button", { Class: "Round", Type: "button", AriaLabel: "Flip Camera", Html: Icons.Flip });
    const Flash = H("button", { Class: "Round", Type: "button", AriaLabel: "Flash", Html: Icons.Flash });
    const Aside = H("div", { Class: "Tools Aim2" }, Flash, Flip);
    const Retake = H("button", { Class: "Round Edge", Type: "button", AriaLabel: "Retake", Html: Icons.Close });
    const Draw = H("button", { Class: "Round", Type: "button", AriaLabel: "Draw", Html: Icons.Pencil });
    const Type = H("button", { Class: "Round", Type: "button", AriaLabel: "Add Text", Html: Icons.Text });
    const Undo = H("button", { Class: "Round", Type: "button", AriaLabel: "Undo", Html: Icons.Retake });
    const Edits = H("div", { Class: "Tools Edit2" }, Draw, Type, Undo);
    const Palette = H("div", { Class: "Shades" }, Shades.map(function (Color, Index) {
      return H("button", { Class: "Dot Shade" + Index + (Index === 0 ? " On" : ""), Type: "button", AriaLabel: "Color " + (Index + 1), Click: function () {
        State.Shade = Index;
        Array.prototype.forEach.call(Palette.children, function (Dot, At) { Dot.className = "Dot Shade" + At + (At === Index ? " On" : ""); });
      } });
    }));
    const Next = Quick
      ? H("button", { Class: "Pill Hot Big2 Next", Type: "button" }, H("span", { Text: "Send" }), H("span", { Class: "Lens2", Html: Icons.Paper }))
      : H("button", { Class: "Pill Hot Big2 Next", Type: "button" }, H("span", { Text: "Send To" }), H("span", { Class: "Lens2", Html: Icons.Next }));
    const More = Quick ? H("button", { Class: "Pill More2", Type: "button", Text: "Send To" }) : (Ctx.Cloud.Keep ? H("button", { Class: "Pill More2 Keep9", Type: "button" }, H("span", { Class: "Lens2", Html: Icons.Plus }), H("span", { Text: "Add To Week" })) : null);
    const Chip = Options.Reply ? H("div", { Class: "Chip9 Pill" }, H("span", { Class: "Lens2", Html: Icons.Reply }), H("span", { Text: "Replying To " }), Parts.Who(Ctx, Options.Reply, true)) : null;
    const Quit = Options.Done ? H("button", { Class: "Round Quit2", Type: "button", AriaLabel: "Close Camera", Html: Icons.Close, Click: function () { Options.Done(null); } }) : null;
    const Back = H("button", { Class: "Round", Type: "button", AriaLabel: "Back", Html: Icons.Back });
    const Dests = H("div", { Class: "Dests" });
    const Send = H("button", { Class: "Pill Hot Big2 Dim", Type: "button" }, H("span", { Text: "Send" }), H("span", { Class: "Lens2", Html: Icons.Paper }));
    const Pick = H("div", { Class: "Pick" }, H("div", { Class: "Row" }, Back, H("div", { Class: "Words", Text: "Send To" })), Dests, H("div", { Class: "Row Ends" }, Send));
    const Stage = H("div", { Class: "Stage Dark" }, Screen, Ink, Layer, Burst, Blink, Notice, Aside, Shutter, Retake, Edits, Palette, More, Next, Pick, Chip, Quit);

    const Mode = function (Name) {
      State.Mode = Name;
      Stage.className = "Stage " + Name + (Name === "Edit" && State.Draw ? " Draw" : "");
    };

    const Redraw = function () {
      const Brush = Ink.getContext("2d");
      Brush.clearRect(0, 0, Ink.width, Ink.height);
      Paint(Brush, Ink.width, Ink.height, { Strokes: State.Strokes, Texts: [] });
    };

    const Reset = function () {
      State.Shot = null;
      State.Strokes = [];
      State.Notes = [];
      State.History = [];
      State.Live = null;
      State.Drag = null;
      State.Draw = false;
      Draw.className = "Round";
      Dom.Clear(Layer);
      Redraw();
    };

    const Gather = function () {
      return {
        Strokes: State.Strokes,
        Texts: State.Notes.filter(function (Note) { return Note.Input.value.trim(); }).map(function (Note) { return { Text: Note.Input.value.trim(), Y: Note.Y }; })
      };
    };

    const Stop = function () {
      State.Ask = (State.Ask || 0) + 1;
      if (State.Session && State.Session.Stop) State.Session.Stop();
      State.Session = null;
    };

    const Start = async function () {
      Stop();
      const Ask = State.Ask;
      try {
        const Session = await Tools.Open(State.Facing);
        if (Ask !== State.Ask || State.Gone) {
          if (Session && Session.Stop) Session.Stop();
          return;
        }
        State.Session = Session;
        Dom.Fill(Screen, Session.Video);
        Mode("Aim");
      } catch (Problem) {
        if (Ask === State.Ask && !State.Gone) Mode("Dark");
      }
    };

    const Again = H("button", { Class: "Pill Hot", Type: "button", Text: "Allow Camera", Click: Start });
    Dom.Fill(Notice, H("div", { Class: "Words", Text: "Camera Access Is Needed" }), H("div", { Class: "Small", Text: "Allow the camera to take a Sup" }), Again);
    Ctx.Stops.push(function () {
      State.Gone = true;
      Stop();
    });

    const Count = function () {
      return Object.keys(State.Chosen).filter(function (Id) { return State.Chosen[Id]; });
    };

    const Check = function () {
      Send.className = Count().length ? "Pill Hot Big2" : "Pill Hot Big2 Dim";
    };

    const Place = function (Note) {
      if (Note.Band.style) Note.Band.style.top = (Note.Y * 100) + "%";
    };

    const Spot = function (Event) {
      const Box = Stage.getBoundingClientRect();
      return { X: Math.min(1, Math.max(0, (Event.clientX - Box.left) / Box.width)), Y: Math.min(1, Math.max(0, (Event.clientY - Box.top) / Box.height)) };
    };

    const Write = function () {
      const Input = H("input", { Class: "Said2", Type: "text", MaxLength: 80, Placeholder: "Type", AriaLabel: "Text" });
      const Grip = H("span", { Class: "Grip" });
      const Band = H("div", { Class: "Band" }, Grip, Input);
      const Note = { Y: 0.5, Input: Input, Band: Band };
      Grip.addEventListener("pointerdown", function (Event) {
        State.Drag = Note;
        if (Event.preventDefault) Event.preventDefault();
      });
      Place(Note);
      State.Notes.push(Note);
      State.History.push({ Kind: "Note", Note: Note });
      Layer.appendChild(Band);
      if (Input.focus) Input.focus();
      return Note;
    };

    Stage.addEventListener("pointermove", function (Event) {
      if (State.Drag) {
        State.Drag.Y = Math.min(0.94, Math.max(0.06, Spot(Event).Y));
        Place(State.Drag);
      }
    });
    Stage.addEventListener("pointerup", function () { State.Drag = null; });

    Ink.addEventListener("pointerdown", function (Event) {
      if (State.Mode !== "Edit" || !State.Draw) return;
      const At = Spot(Event);
      State.Live = { Color: Shades[State.Shade], Size: Thin, Points: [[At.X, At.Y]] };
      State.Strokes.push(State.Live);
      State.History.push({ Kind: "Stroke", Stroke: State.Live });
      if (Event.preventDefault) Event.preventDefault();
      Redraw();
    });
    Ink.addEventListener("pointermove", function (Event) {
      if (!State.Live) return;
      const At = Spot(Event);
      State.Live.Points.push([At.X, At.Y]);
      Redraw();
    });
    const Lift = function () { State.Live = null; };
    Ink.addEventListener("pointerup", Lift);
    Ink.addEventListener("pointerleave", Lift);

    Draw.addEventListener("click", function () {
      State.Draw = !State.Draw;
      Draw.className = State.Draw ? "Round On" : "Round";
      Mode("Edit");
    });

    Type.addEventListener("click", function () {
      State.Draw = false;
      Draw.className = "Round";
      Mode("Edit");
      Write();
    });

    Undo.addEventListener("click", function () {
      const Last = State.History.pop();
      if (!Last) return;
      if (Last.Kind === "Stroke") {
        State.Strokes.splice(State.Strokes.indexOf(Last.Stroke), 1);
        Redraw();
      } else {
        State.Notes.splice(State.Notes.indexOf(Last.Note), 1);
        Layer.removeChild(Last.Note.Band);
      }
    });

    Retake.addEventListener("click", function () {
      Reset();
      Dom.Fill(Screen, State.Session.Video);
      Mode("Aim");
    });

    const Choose = function () {
      State.Draw = false;
      Draw.className = "Round";
      Mode("Choose");
    };
    Next.addEventListener("click", function () {
      if (Quick) Ship([Preset]);
      else Choose();
    });
    if (More) More.addEventListener("click", function () { if (Quick) Choose(); else Save(); });

    Back.addEventListener("click", function () { Mode("Edit"); });

    Flip.addEventListener("click", async function () {
      if (!State.Session || State.Busy || State.Mode !== "Aim") return;
      State.Busy = true;
      State.Facing = State.Facing === "user" ? "environment" : "user";
      Stop();
      await Start();
      State.Busy = false;
    });

    Flash.addEventListener("click", function () {
      State.Flash = !State.Flash;
      Flash.className = State.Flash ? "Round On" : "Round";
    });

    Screen.addEventListener("dblclick", function () { Flip.click(); });

    Ctx.Cloud.Inbox().then(function (Found) {
      const Rows = Found.filter(function (Row) { return Row.Data.Kind !== "Team"; });
      Dom.Fill(Dests, Rows.map(function (Row) {
        const Other = Row.Data.Kind === "Direct" ? Row.Data.Members.find(function (Uid) { return Uid !== Ctx.Me; }) : null;
        const Dest = H("button", { Class: "Dest", Type: "button" },
          Parts.Room(Ctx, Row.Id, Row.Data),
          H("span", { Class: "Whose" }, H("span", { Class: "Big" }, Other ? Parts.Who(Ctx, Other, true) : H("span", { Text: Row.Data.Name })), H("span", { Class: "Small", Text: Other ? "DM" : "GC" })),
          H("span", { Class: "Tick2", Html: Icons.Check }));
        Dest.addEventListener("click", function () {
          State.Chosen[Row.Id] = !State.Chosen[Row.Id];
          Dest.className = State.Chosen[Row.Id] ? "Dest On" : "Dest";
          Check();
        });
        if (Preset === Row.Id) {
          State.Chosen[Row.Id] = true;
          Dest.className = "Dest On";
        }
        return Dest;
      }));
      if (!Rows.length) Dests.appendChild(H("div", { Class: "Small", Text: "Start a DM or a GC first" }));
      Check();
    }).catch(function (Problem) { Say(Ctx, Problem); });

    Shutter.addEventListener("click", async function () {
      if (!State.Session || State.Busy || State.Mode !== "Aim") return;
      State.Busy = true;
      try {
        const Lit = State.Flash && State.Session.Facing === "environment" && State.Session.Torch;
        if (State.Flash && State.Session.Facing !== "environment") Burst.className = "Burst Lit";
        if (Lit) await State.Session.Torch(true);
        Blink.className = "Blink Hit";
        const Shot = await Tools.Shoot(State.Session);
        if (Lit) await State.Session.Torch(false);
        Burst.className = "Burst";
        Reset();
        State.Shot = Shot;
        Dom.Fill(Screen, H("img", { Class: "Lens Still2", Src: Shot.Url, Alt: "Your Sup" }));
        Mode("Edit");
        setTimeout(function () { Blink.className = "Blink"; }, 70);
      } catch (Problem) {
        Blink.className = "Blink";
        Burst.className = "Burst";
        Say(Ctx, Problem);
      }
      State.Busy = false;
    });

    const Ship = async function (Targets) {
      if (!State.Shot || !Targets.length || State.Busy) return;
      State.Busy = true;
      try {
        const Marks = Gather();
        const Marked = Marks.Strokes.length || Marks.Texts.length;
        const Base64 = Marked && Tools.Compose ? await Tools.Compose(State.Shot, Marks) : State.Shot.Base64;
        const Hash = await Fingerprint(Base64);
        for (const Id of Targets) await Ctx.Cloud.Snap(Id, Base64, "", Hash);
        if (Options.Done) {
          Ctx.Say(Targets.length === 1 ? "Sent" : "Sent To " + Targets.length + " Chats");
          State.Busy = false;
          Options.Done(Targets);
          return;
        }
        Ctx.Say("Sent To " + Targets.length + (Targets.length === 1 ? " Chat" : " Chats"));
        Refresh();
      } catch (Problem) {
        Say(Ctx, Problem);
      }
      State.Busy = false;
    };

    const Refresh = function () {
      Reset();
      State.Chosen = {};
      Array.prototype.forEach.call(Dests.children || [], function (Dest) { if (Dest.className) Dest.className = "Dest"; });
      Check();
      if (State.Session) Dom.Fill(Screen, State.Session.Video);
      Mode("Aim Thanks");
      setTimeout(function () { if (Stage.className === "Stage Aim Thanks") Mode("Aim"); }, 1400);
    };

    const Save = async function () {
      if (!State.Shot || State.Busy) return;
      State.Busy = true;
      try {
        const Marks = Gather();
        const Marked = Marks.Strokes.length || Marks.Texts.length;
        const Base64 = Marked && Tools.Compose ? await Tools.Compose(State.Shot, Marks) : State.Shot.Base64;
        await Ctx.Cloud.Keep(Base64, "", await Fingerprint(Base64));
        Ctx.Say("Added To Your Week");
        Refresh();
        if (Options.Kept) Options.Kept();
      } catch (Problem) {
        Say(Ctx, Problem);
      }
      State.Busy = false;
    };
    Send.addEventListener("click", function () { Ship(Count()); });

    Start();

    return { Stage: Stage, Stop: function () { State.Gone = true; Stop(); } };
  };

  const Make = function (Ctx, Preset) {
    const Say = Parts.Say;
    const Viewer = H("div", { Class: "Viewer" });
    const Deck = H("div", { Class: "Deck" });
    const Held = { Lens: null };
    const Mount = function (Options) {
      if (Held.Lens) Held.Lens.Stop();
      Held.Lens = Lens(Ctx, Options);
      Dom.Fill(Deck, Held.Lens.Stage);
    };
    const Normal = function () { Mount({ Preset: Preset }); };
    const Shut = function () {
      Viewer.className = "Viewer";
      Fill();
    };
    const Reveal = function (Item, Seen) {
      Show(Ctx, Viewer, Seen, Shut, Item.Room.Kind === "Team" ? null : function () {
        Shut();
        Mount({ Preset: Item.Chat, Reply: Seen.Author, Done: Normal });
      });
    };
    Viewer.addEventListener("click", function (Event) { if (Event.target === Viewer) Shut(); });
    Viewer.addEventListener("keydown", function (Event) { if (Event.key === "Escape") Shut(); });
    Normal();

    const Waiting = H("div", { Class: "Waiting" });
    const Fill = function () { return Ctx.Cloud.Waiting().then(function (Rows) {
      Dom.Fill(Waiting, Rows.length ? Rows.map(function (Row) {
        return H("button", { Class: "Gift", Type: "button", Click: async function () {
          try {
            const Seen = await Ctx.Cloud.Peek(Row.Chat, Row.Id);
            if (!Seen) {
              Ctx.Fail("Gone");
              Fill();
              return;
            }
            Reveal(Row, Seen);
          } catch (Problem) {
            Say(Ctx, Problem);
          }
        } },
          H("span", { Class: "Halo8" }, Parts.Face(Ctx, Row.Data.Author, true)),
          H("span", { Class: "Whose" }, H("span", { Class: "Big" }, Parts.Who(Ctx, Row.Data.Author, true)), H("span", { Class: "Prev", Text: Row.Room.Kind === "Direct" ? "Sent You A Sup" : "In " + Row.Room.Name })),
          H("span", { Class: "Age", Text: Ago(Row.Data.At) }));
      }) : H("div", { Class: "Hollow2", Text: "No Sups Waiting" }));
    }).catch(function (Problem) { Say(Ctx, Problem); }); };
    Fill();

    const Head = H("div", { Class: "Top6" }, H("h1", { Class: "Title6", Text: "Camera" }));
    return H("div", { Class: "Booth Mail" },
      H("section", { Class: "Pane Roster" }, Head, H("div", { Class: "Cap", Text: "Waiting For You" }), Waiting),
      H("section", { Class: "Pane Studio" }, Deck),
      Viewer);
  };

  return { Ago: Ago, Fingerprint: Fingerprint, Make: Make, Lens: Lens, Show: Show, Gear: Gear, Encode: Encode, Paint: Paint, Url: Url, Budget: Budget, Shades: Shades };
})();

if (typeof module !== "undefined") module.exports = Sups;
