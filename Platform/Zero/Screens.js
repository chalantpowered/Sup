const Screens = (function () {
  const H = Dom.Make;
  const Shape = typeof Model !== "undefined" ? Model : require("./Model.js");
  const Section = Parts.Section;
  const Field = Parts.Field;
  const Try = Parts.Try;

  const Pick = function (Names) {
    return H("select", {}, Names.map(function (Name) { return H("option", { Value: Name, Text: Name }); }));
  };

  const Button = function (Text, Work) {
    return H("button", { Text: Text, Click: Work });
  };

  const Handles = async function (Ctx, Text) {
    const Uids = [];
    for (const Handle of Dom.Words(Text)) {
      const Uid = await Ctx.Cloud.Find(Handle.replace(/^@/, ""));
      if (!Uid) throw new Error("No such handle: " + Handle);
      Uids.push(Uid);
    }
    return Uids;
  };

  const Entry = function (Ctx, Path, Data, Refresh, Scope, Extra) {
    const Box = H("div", { Class: "Entry" });
    Box.appendChild(H("div", { Class: "Head" }, Parts.Who(Ctx, Data.Author), " ", Dom.Time(Data.At || Data.Published || Data.Created), Data.Edited ? " (edited)" : ""));
    if (Data.Deleted) {
      Box.appendChild(H("div", { Class: "Gone", Text: "(deleted)" }));
      return Box;
    }
    if (Extra) Box.appendChild(Extra);
    if (Data.Files) Box.appendChild(Parts.Files(Ctx, Data.Files));
    Box.appendChild(Parts.Reactions(Ctx, Path, Data, Refresh));
    return Box;
  };

  const Comments = function (Ctx, Path, Scope) {
    const Holder = H("div", { Class: "Comments" });
    let Inner = null;
    const Toggle = Button("Comments", function () {
      if (Inner) {
        Inner.Stop();
        Inner = null;
        Dom.Clear(Holder);
        Toggle.textContent = "Comments";
        return;
      }
      Inner = Parts.Feed(Ctx, Ctx.Cloud.Places.Comments(Path), { Scope: Scope, Hint: "Comment" });
      Ctx.Stops.push(Inner.Stop);
      Holder.appendChild(Inner.Element);
      Toggle.textContent = "Hide comments";
    });
    return H("div", {}, Toggle, Holder);
  };

  const Friendly = function (Problem) {
    const Code = (Problem && (Problem.code || Problem.Code)) || "";
    const Words = {
      "auth/invalid-credential": "Wrong Username Or Password.",
      "auth/wrong-password": "Wrong Username Or Password.",
      "auth/user-not-found": "Wrong Username Or Password.",
      "auth/email-already-in-use": "That Username Is Taken.",
      "auth/weak-password": "Choose A Password Of At Least 6 Characters.",
      "auth/invalid-email": "That Username Does Not Look Right.",
      "auth/missing-password": "Enter Your Password.",
      "auth/too-many-requests": "Too Many Attempts. Try Again Later.",
      "auth/network-request-failed": "No Connection.",
      "auth/operation-not-allowed": "Sign In Is Not Available Right Now."
    };
    return Words[Code] || Parts.Plain(Problem && Problem.message);
  };

  const Domain = "@sup.invalid";

  const Login = function (Who) {
    return Who + Domain;
  };

  const Named = function (Email) {
    const Text = String(Email || "");
    return Text.slice(-Domain.length) === Domain ? Text.slice(0, -Domain.length) : null;
  };

  const Waves = function (Ctx) {
    const Top = H("canvas", { Class: "Wave Top" });
    const Low = H("canvas", { Class: "Wave Low" });
    if (Ctx.Stops && typeof Mark !== "undefined") {
      const Win = typeof window !== "undefined" ? window : null;
      Ctx.Stops.push(Mark.Mount(Top, Win, "Top"));
      Ctx.Stops.push(Mark.Mount(Low, Win, "Low"));
    }
    return [Top, Low];
  };

  const Teller = function () {
    const Note = H("div", { Class: "Note" });
    const Said = H("div", { Class: "Fold Said Shut" }, H("div", { Class: "Inner" }, Note));
    const Tell = function (Text) {
      if (Text) {
        Note.textContent = Text;
        Said.className = "Fold Said";
      } else {
        Said.className = "Fold Said Shut";
      }
    };
    return { Element: Said, Tell: Tell };
  };

  const Law = function (Ctx) {
    const Tick = H("input", { Type: "checkbox" });
    const Open = H("button", { Class: "Terms", Type: "button", Text: "TOS" });
    const Line = H("label", { Class: "Check" }, Tick, H("span", { Class: "Tick" }), H("span", { Class: "Say" }, "I Agree To The ", Open, "."));
    const Close = H("button", { Class: "Done", Type: "button", Text: "Close" });
    const Body = H("div", { Class: "Body" },
        H("div", { Class: "Head4" }, H("h2", { Text: "Terms Of Service" }), H("div", { Class: "Sub", Text: "Version " + (Ctx.Version || "") })),
        Terms.Sections(Shape.Limits, Ctx.Version || "").map(function (Part) {
          return H("div", { Class: "Part" }, H("h3", { Text: Part.Title }), Part.Body.map(function (Line_) { return H("p", { Text: Line_ }); }));
        }),
        Close);
    Body.tabIndex = -1;
    const Sheet = H("div", { Class: "Sheet" }, Body);
    Parts.Glide(Body);
    const Modal = H("div", { Class: "Modal" }, Sheet);
    const Show = function (On) {
      Modal.className = On ? "Modal Open" : "Modal";
      if (!On) return;
      Body.scrollTop = 0;
      if (Body.focus) Body.focus({ preventScroll: true });
    };
    Open.addEventListener("click", function (Event) {
      if (Event && Event.preventDefault) Event.preventDefault();
      if (Event && Event.stopPropagation) Event.stopPropagation();
      Show(true);
    });
    Close.addEventListener("click", function () { Show(false); });
    Modal.addEventListener("click", function (Event) { if (Event.target === Modal) Show(false); });
    Modal.addEventListener("keydown", function (Event) { if (Event.key === "Escape") Show(false); });
    return { Tick: Tick, Line: Line, Modal: Modal };
  };

  const Account = function (Ctx) {
    const Logo = H("canvas", { Class: "Logo5" });
    if (Ctx.Stops && typeof Mark !== "undefined") Ctx.Stops.push(Mark.Mount(Logo, typeof window !== "undefined" ? window : null, "Logo"));
    const State = { Up: true };
    const Said = Teller();
    const Tell = Said.Tell;
    const Mail = Field("Username", { Type: "text", Bare: true });
    const Pass = Field("Password", { Type: "password", Bare: true });
    const Again = Field("Confirm Password", { Type: "password", Bare: true });
    const Form = H("div", { Class: "Fold Form" }, H("div", { Class: "Inner" }, Again.Element));
    const Up = H("button", { Class: "Tab On", Text: "Sign Up" });
    const In = H("button", { Class: "Tab", Text: "Sign In" });
    const Word = H("span", { Class: "Word", Text: "Sign In" });
    const Other = H("span", { Class: "Word On", Text: "Sign Up" });
    const Stack = H("div", { Class: "Stack5" });
    const Mode = function (Up_) {
      State.Up = Up_;
      Stack.className = Up_ ? "Stack5" : "Stack5 In5";
      In.className = Up_ ? "Tab" : "Tab On";
      Up.className = Up_ ? "Tab On" : "Tab";
      Form.className = Up_ ? "Fold Form" : "Fold Form Shut";
      Word.className = Up_ ? "Word" : "Word On";
      Other.className = Up_ ? "Word On" : "Word";
      Tell("");
    };
    const Run = async function () {
      Tell("");
      if (State.Up && Pass.Input.value !== Again.Input.value) {
        Tell("The Passwords Do Not Match.");
        return;
      }
      const Who = Mail.Input.value.trim().replace(/^@/, "").toLowerCase();
      if (!Shape.Limits.Handle.test(Who)) {
        Tell("Usernames Are 3 To 20 Of a-z, 0-9 And _.");
        return;
      }
      if (State.Up && !Guard.Check(Who, "Name").Ok) {
        Tell("Pick A Different Username.");
        return;
      }
      if (Ctx.Fade) Ctx.Fade(true);
      try {
        await (State.Up ? Ctx.Link.SignUp(Login(Who), Pass.Input.value) : Ctx.Link.SignIn(Login(Who), Pass.Input.value));
      } catch (Problem) {
        if (Ctx.Fade) Ctx.Fade(false);
        Tell(Friendly(Problem));
      }
    };
    const Go = H("button", { Class: "Go", Click: Run }, Word, Other);
    const Badge = "<svg viewBox=\"0 0 40 24\" fill=\"none\" stroke=\"#000\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"1.5\" y=\"1.5\" width=\"37\" height=\"21\" rx=\"10.5\" stroke-width=\"3\"/><path d=\"M23.2,7.4 C22.6,6.2 19.9,6.5 18.9,8.4 C18.1,10 19.1,10.8 20.3,11.6 C21.9,12.7 22.6,14.1 21.5,16.2 C20.5,18.2 17.9,19.2 16.5,18.4\" stroke-width=\"2.6\"/></svg>";
    const Key = H("button", { Class: "Pass5", Type: "button", Click: function () { Tell("Sup Pass Is Coming Soon."); } }, H("span", { Class: "Badge6", Html: Badge }), H("span", { Text: "Sup Pass" }));
    In.addEventListener("click", function () { Mode(false); });
    Up.addEventListener("click", function () { Mode(true); });
    [Mail.Input, Pass.Input, Again.Input].forEach(function (Box) {
      Box.addEventListener("keydown", function (Event) { if (Event.key === "Enter") Run(); });
    });
    return H("div", { Class: "Account" },
      H("div", { Class: "Middle" },
        Dom.Fill(Stack,
          H("h1", { Class: "Hello5 Rise", AriaLabel: "Welcome to Sup" }, Logo),
          H("div", { Class: "Card Rise" },
            H("div", { Class: "Tabs" }, Up, In),
            Key,
            H("div", { Class: "Or5" }, H("span", { Text: "or" })),
            Mail.Element,
            Pass.Element,
            Form,
            Said.Element,
            Go))));
  };

  const Profile = function (Ctx) {
    const Known = Named(Ctx.User && Ctx.User.Email);
    const Tools = Ctx.Gear || {};
    const State = { Bytes: null, Hash: null, Agreed: false, Busy: false };
    const Said = Teller();
    const Tell = Said.Tell;
    const Handle = Known ? null : Field("Username", { Type: "text", Bare: true });
    const Name = Field("Name", { Type: "text", Bare: true });
    const Bio = Field("Bio", { Tag: "textarea", Bare: true, Rows: 3 });
    const Terms_ = Law(Ctx);
    const Seed = Ctx.Me || Known || "";
    const Face = H("span", { Class: "Face5 Hue" + Parts.Hue(Seed), Text: Parts.Glyph(Seed) });
    const Picker = H("input", { Type: "file", Accept: "image/*", Class: "Hidden2" });
    const Upload = H("button", { Class: "Pick5", Type: "button", Text: "Upload Photo" });
    const Remove = H("button", { Class: "Drop5 Gone5", Type: "button", Text: "Remove" });
    const Show = function (Bytes) {
      if (!Bytes) {
        Dom.Fill(Face, Parts.Glyph(Seed));
        Upload.textContent = "Upload Photo";
        Remove.className = "Drop5 Gone5";
        return;
      }
      const Url = typeof URL !== "undefined" && URL.createObjectURL && typeof Blob !== "undefined" ? URL.createObjectURL(new Blob([Bytes], { type: "image/jpeg" })) : "";
      Dom.Fill(Face, H("img", { Src: Url, Alt: "" }));
      Upload.textContent = "Replace Photo";
      Remove.className = "Drop5";
    };
    Upload.addEventListener("click", function () { Picker.click(); });
    Face.addEventListener("click", function () { Picker.click(); });
    Remove.addEventListener("click", function () {
      State.Bytes = null;
      State.Hash = null;
      Picker.value = "";
      Show(null);
    });
    Picker.addEventListener("change", async function () {
      const File = Picker.files && Picker.files[0];
      if (!File) return;
      Tell("");
      try {
        const Bytes = Tools.Square ? await Tools.Square(File) : await Settings.Square(File);
        State.Hash = typeof createImageBitmap === "function" ? await Guard.Fingerprint(new Blob([Bytes])).catch(function () { return null; }) : null;
        State.Bytes = Bytes;
        Show(Bytes);
      } catch (Problem) {
        Tell(Parts.Plain(Problem && Problem.message));
      }
    });
    const Run = async function () {
      if (State.Busy) return;
      Tell("");
      const Who = Known || Handle.Input.value.trim().replace(/^@/, "").toLowerCase();
      if (!Known && !Shape.Limits.Handle.test(Who)) {
        Tell("Usernames Are 3 To 20 Of a-z, 0-9 And _.");
        return;
      }
      if (!Name.Input.value.trim()) {
        Tell("Enter Your Name.");
        return;
      }
      if (!Terms_.Tick.checked) {
        Tell("Agree To The TOS To Continue.");
        return;
      }
      State.Busy = true;
      if (Ctx.Fade) Ctx.Fade(true);
      if (!State.Agreed) {
        try {
          await Ctx.Cloud.Agree(Ctx.Version);
        } catch (Problem) {
          Ctx.Say("Could Not Record The Agreement.");
        }
        State.Agreed = true;
      }
      try {
        await Ctx.Cloud.Register(Who, Name.Input.value.trim(), Bio.Input.value.trim());
      } catch (Problem) {
        State.Busy = false;
        if (Ctx.Fade) Ctx.Fade(false);
        Tell(Parts.Plain(Problem && Problem.message));
        return;
      }
      if (State.Bytes) {
        try {
          await Ctx.Cloud.Picture(State.Bytes, "image/jpeg", State.Hash);
        } catch (Problem) {
          Ctx.Say("Could Not Save The Photo.");
        }
      }
      return Ctx.Restart();
    };
    const Go = H("button", { Class: "Go", Click: Run }, H("span", { Class: "Word On", Text: "Continue" }));
    [Name.Input].concat(Handle ? [Handle.Input] : []).forEach(function (Box) {
      Box.addEventListener("keydown", function (Event) { if (Event.key === "Enter") Run(); });
    });
    const Card = H("div", { Class: "Card Rise" },
      H("h1", { Class: "Title5", Text: "Create Your Profile" }),
      H("div", { Class: "Me5" },
        Face,
        H("div", { Class: "Who5" },
          H("div", { Class: "Handle5", Text: Known ? "@" + Known : "Your Photo" }),
          H("div", { Class: "Row5" }, Upload, Remove))),
      Picker,
      Handle ? Handle.Element : null,
      Name.Element,
      Bio.Element,
      Terms_.Line,
      Said.Element,
      Go);
    if (Known) {
      Ctx.Cloud.Find(Known).then(function (Owner) {
        if (!Owner || Owner === Ctx.Me) return;
        Dom.Fill(Card,
          H("h1", { Class: "Title5", Text: "Create Your Profile" }),
          H("div", { Class: "Note", Text: "@" + Known + " Is Already Taken." }),
          H("button", { Class: "Go", Click: function () {
            const Gone = Ctx.Link.Drop ? Ctx.Link.Drop() : Ctx.Link.SignOut();
            return Promise.resolve(Gone).catch(function () { return Ctx.Link.SignOut(); });
          } }, H("span", { Class: "Word On", Text: "Pick Another Username" })));
      }).catch(function () {});
    }
    return H("div", { Class: "Account Profile5" }, Waves(Ctx), H("div", { Class: "Middle" }, Card), Terms_.Modal);
  };

  const Chats = function (Ctx) {
    const List = H("div", { Class: "List" });
    const Load = function () {
      return Ctx.Cloud.Inbox().then(function (Rows) {
        Dom.Fill.apply(null, [List].concat(Rows.map(function (Row) {
          const Other = Row.Data.Kind === "Direct" ? Row.Data.Members.find(function (Uid) { return Uid !== Ctx.Me; }) : null;
          return H("div", { Class: "Item" },
            Button(Row.Data.Kind !== "Direct" ? Row.Data.Name : "DM", function () { Ctx.Go("Chat", Row.Id); }),
            " ", Other ? Parts.Who(Ctx, Other) : Row.Data.Members.length + " people",
            " ", Dom.Time(Row.Data.Updated));
        })));
        if (!Rows.length) List.appendChild(H("div", { Text: "No Chats Yet" }));
      }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    };
    const Handle = Field("Handle", { Placeholder: "friend" });
    const Name = Field("GC name");
    const Others = Field("Handles, comma separated");
    Load();
    return Section("Chats",
      List,
      Section("New DM",
        Handle.Element,
        Button("Open", function () {
          Try(Ctx, async function () {
            const Uid = await Ctx.Cloud.Find(Handle.Input.value.replace(/^@/, ""));
            if (!Uid) throw new Error("No such handle");
            return Ctx.Cloud.Direct(Uid);
          }, function (Id) { Ctx.Go("Chat", Id); });
        })),
      Section("New GC (up to " + Shape.Limits.Members + ")",
        Name.Element,
        Others.Element,
        Button("Create", function () {
          Try(Ctx, async function () { return Ctx.Cloud.Group(Name.Input.value, await Handles(Ctx, Others.Input.value)); }, function (Id) { Ctx.Go("Chat", Id); });
        }))
    );
  };

  const Chat = function (Ctx, Id) {
    const Root = Section("Chat");
    Ctx.Cloud.Conversation(Id).then(function (Found) {
      if (!Found) {
        Root.appendChild(H("div", { Text: "Chat not found" }));
        return;
      }
      const Data = Found.Data;
      Root.firstChild.textContent = Data.Kind === "Group" ? "GC: " + Data.Name : "DM";
      const People = H("div", { Class: "People" }, "Members: ");
      Data.Members.forEach(function (Uid) {
        People.appendChild(H("span", {}, Parts.Who(Ctx, Uid), Data.Owner === Uid ? " (owner) " : " "));
        if (Data.Kind === "Group" && Data.Owner === Ctx.Me && Uid !== Ctx.Me) {
          People.appendChild(Button("Remove", function () { Try(Ctx, function () { return Ctx.Cloud.Exclude(Id, Uid); }, function () { Ctx.Redo(); }); }));
          People.appendChild(Button("Make owner", function () { Try(Ctx, function () { return Ctx.Cloud.Hand(Id, Uid); }, function () { Ctx.Redo(); }); }));
        }
        if (Data.Kind === "Direct" && Uid !== Ctx.Me) {
          People.appendChild(Button("Block", function () { Try(Ctx, function () { return Ctx.Cloud.Block(Uid); }, function () { Ctx.Say("Blocked"); }); }));
        }
      });
      Root.appendChild(People);
      if (Data.Kind === "Group") {
        const Name = Field("Rename");
        const Add = Field("Add handles");
        Root.appendChild(Name.Element);
        Root.appendChild(Button("Rename", function () { Try(Ctx, function () { return Ctx.Cloud.Rename(Id, Name.Input.value); }, function () { Ctx.Redo(); }); }));
        Root.appendChild(Add.Element);
        Root.appendChild(Button("Add", function () { Try(Ctx, async function () { return Ctx.Cloud.Invite(Id, await Handles(Ctx, Add.Input.value)); }, function () { Ctx.Redo(); }); }));
        if (Data.Owner !== Ctx.Me) Root.appendChild(Button("Leave", function () { Try(Ctx, function () { return Ctx.Cloud.Leave(Id); }, function () { Ctx.Go("Chats"); }); }));
      }
      const Feed = Parts.Feed(Ctx, Ctx.Cloud.Places.Chat(Id), { Scope: "Chat/" + Id });
      Ctx.Seen.Mark(Id);
      Ctx.Stops.push(function () { Ctx.Seen.Mark(Id); });
      Ctx.Stops.push(Feed.Stop);
      Root.appendChild(Button("Send A Sup", function () { Ctx.Go("Sups", Id); }));
      Root.appendChild(Feed.Element);
    }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    return Root;
  };

  const Servers = function (Ctx) {
    const Mine = H("div", { Class: "List" });
    const Open = H("div", { Class: "List" });
    Ctx.Cloud.Mine().then(function (Rows) {
      Dom.Fill.apply(null, [Mine].concat(Rows.map(function (Row) {
        return H("div", { Class: "Item" }, Button(Row.Data.Name, function () { Ctx.Go("Server", Row.Id); }), " ", Row.Seat.Rank);
      })));
      if (!Rows.length) Mine.appendChild(H("div", { Text: "You have not joined any servers" }));
    }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    Ctx.Cloud.Discover().then(function (Rows) {
      Dom.Fill.apply(null, [Open].concat(Rows.map(function (Row) {
        return H("div", { Class: "Item" }, Row.Data.Name, " ", Row.Data.About, " ",
          Button("Join", function () { Try(Ctx, function () { return Ctx.Cloud.Join(Row.Id); }, function () { Ctx.Go("Server", Row.Id); }); }));
      })));
      if (!Rows.length) Open.appendChild(H("div", { Text: "No public servers" }));
    }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    const Name = Field("Name");
    const About = Field("About");
    const Public = Field("Public", { Type: "checkbox", Checked: true });
    const Code = Field("Invite code");
    return Section("Servers",
      Section("Yours", Mine),
      Section("Discover", Open),
      Section("Create a server", Name.Element, About.Element, Public.Element,
        Button("Create", function () { Try(Ctx, function () { return Ctx.Cloud.Found(Name.Input.value, Public.Input.checked, About.Input.value); }, function (Id) { Ctx.Go("Server", Id); }); })),
      Section("Join with an invite", Code.Element,
        Button("Join", function () {
          Try(Ctx, async function () {
            const Found = await Ctx.Cloud.Lookup(Code.Input.value.trim());
            if (!Found) throw new Error("Invite not found");
            await Ctx.Cloud.Join(Found.Data.Server, Code.Input.value.trim());
            return Found.Data.Server;
          }, function (Id) { Ctx.Go("Server", Id); });
        }))
    );
  };

  const Server = function (Ctx, Id) {
    const Root = Section("Server");
    Ctx.Cloud.Venue(Id).then(async function (Found) {
      if (!Found || !Found.Seat) {
        Root.appendChild(H("div", { Text: "You are not a member of this server" }));
        return;
      }
      const Data = Found.Data;
      const Power = Shape.Level(Found.Seat.Rank);
      Root.firstChild.textContent = Data.Name + " (" + Found.Seat.Rank + ")";
      Root.appendChild(H("div", { Text: Data.About }));
      const Redo = function () { Ctx.Redo(); };
      const Nick = Field("Nickname", { Value: Found.Seat.Nick || "" });
      Root.appendChild(Nick.Element);
      Root.appendChild(Button("Set nickname", function () { Try(Ctx, function () { return Ctx.Cloud.Nick(Id, Nick.Input.value); }, Redo); }));
      if (Found.Seat.Rank !== "Owner") Root.appendChild(Button("Leave server", function () { Try(Ctx, function () { return Ctx.Cloud.Depart(Id); }, function () { Ctx.Go("Servers"); }); }));
      const Channels = await Ctx.Cloud.Channels(Id);
      const Rooms = Section("Channels");
      Channels.forEach(function (Row) {
        Rooms.appendChild(H("div", { Class: "Item" },
          Button("#" + Row.Data.Name + (Row.Data.Kind === "Board" ? " (board)" : ""), function () { Ctx.Go("Channel", Id, Row.Id); }),
          " ", Row.Data.Topic, " ",
          Power >= 3 ? Button("Close", function () { Try(Ctx, function () { return Ctx.Cloud.Close(Id, Row.Id); }, Redo); }) : null));
      });
      if (Power >= 3) {
        const Name = Field("Channel name");
        const Kind = Pick(["Text", "Board"]);
        const Topic = Field("Topic");
        Rooms.appendChild(Name.Element);
        Rooms.appendChild(Kind);
        Rooms.appendChild(Topic.Element);
        Rooms.appendChild(Button("Open channel", function () { Try(Ctx, function () { return Ctx.Cloud.Open(Id, Name.Input.value, Kind.value, Topic.Input.value, Channels.length); }, Redo); }));
      }
      Root.appendChild(Rooms);
      const People = Section("Members");
      const Seats = await Ctx.Cloud.Members(Id);
      Seats.forEach(function (Row) {
        const Line = H("div", { Class: "Item" }, Parts.Who(Ctx, Row.Id), " ", Row.Data.Rank, Row.Data.Nick ? " “" + Row.Data.Nick + "”" : "", " ");
        const Lower = Shape.Level(Row.Data.Rank) < Power;
        if (Row.Id !== Ctx.Me && Power >= 2 && Lower) {
          Line.appendChild(Button("Kick", function () { Try(Ctx, function () { return Ctx.Cloud.Kick(Id, Row.Id); }, Redo); }));
          const Why = H("input", { Placeholder: "reason" });
          Line.appendChild(Why);
          Line.appendChild(Button("Ban", function () { Try(Ctx, function () { return Ctx.Cloud.Ban(Id, Row.Id, Why.value); }, Redo); }));
        }
        if (Row.Id !== Ctx.Me && Power >= 3 && Lower) {
          const Rank = Pick(["Member", "Mod", "Admin"]);
          Rank.value = Row.Data.Rank;
          Line.appendChild(Rank);
          Line.appendChild(Button("Set rank", function () { Try(Ctx, function () { return Ctx.Cloud.Rank(Id, Row.Id, Rank.value); }, Redo); }));
        }
        if (Row.Id !== Ctx.Me && Found.Seat.Rank === "Owner") {
          Line.appendChild(Button("Make owner", function () { Try(Ctx, function () { return Ctx.Cloud.Transfer(Id, Row.Id); }, Redo); }));
        }
        People.appendChild(Line);
      });
      Root.appendChild(People);
      if (Power >= 2) {
        const Days = Field("Days", { Type: "number", Value: "7" });
        const Gate = Section("Invites", Days.Element,
          Button("Create invite", function () { Try(Ctx, function () { return Ctx.Cloud.Summon(Id, Number(Days.Input.value)); }, function (Code) { Ctx.Say("Invite code: " + Code); Redo(); }); }));
        (await Ctx.Cloud.Invites(Id)).forEach(function (Row) {
          Gate.appendChild(H("div", { Class: "Item" }, Row.Id, " expires ", Dom.Time(Row.Data.Expires), " ", Button("Revoke", function () { Try(Ctx, function () { return Ctx.Cloud.Revoke(Row.Id); }, Redo); })));
        });
        Root.appendChild(Gate);
        const Wall = Section("Banned");
        (await Ctx.Cloud.Banned(Id)).forEach(function (Row) {
          Wall.appendChild(H("div", { Class: "Item" }, Parts.Who(Ctx, Row.Id), " ", Row.Data.Reason, " ", Button("Unban", function () { Try(Ctx, function () { return Ctx.Cloud.Unban(Id, Row.Id); }, Redo); })));
        });
        Root.appendChild(Wall);
      }
    }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    return Root;
  };

  const Channel = function (Ctx, Server, Id) {
    const Root = Section("Channel");
    Promise.all([Ctx.Cloud.Venue(Server), Ctx.Cloud.Channels(Server)]).then(function (Both) {
      const Found = Both[1].find(function (Row) { return Row.Id === Id; });
      if (!Found || !Both[0] || !Both[0].Seat) {
        Root.appendChild(H("div", { Text: "Channel not available" }));
        return;
      }
      const Board = Found.Data.Kind === "Board";
      Root.firstChild.textContent = "#" + Found.Data.Name + (Board ? " (board)" : "");
      Root.appendChild(Button("Back to server", function () { Ctx.Go("Server", Server); }));
      const Feed = Parts.Feed(Ctx, Ctx.Cloud.Places.Channel(Server, Id, Board), { Scope: "Server/" + Server, Comments: Board, Moderate: Shape.Level(Both[0].Seat.Rank) >= 2 });
      Ctx.Stops.push(Feed.Stop);
      Root.appendChild(Feed.Element);
    }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    return Root;
  };

  const Board = function (Ctx) {
    const List = H("div", { Class: "List" });
    const Load = function () {
      return Ctx.Cloud.Board().then(function (Rows) {
        Dom.Clear(List);
        Rows.forEach(function (Row) {
          const Data = Row.Data;
          const Path = "Board/" + Row.Id;
          const Edit = { On: false };
          const Item = H("div", { Class: "Post" });
          const Body = H("div", {}, H("h3", { Text: (Data.Pinned ? "📌 " : "") + (Data.Deleted ? "(deleted)" : Data.Title) }), H("div", { Class: "Text", Text: Data.Text }));
          Item.appendChild(Entry(Ctx, Path, Data, Load, "Public", Data.Deleted ? null : Body));
          if (!Data.Deleted) {
            Item.appendChild(Comments(Ctx, Path, "Public"));
            if (Ctx.Admin) {
              Item.appendChild(Button(Data.Pinned ? "Unpin" : "Pin", function () { Try(Ctx, function () { return Ctx.Cloud.Pin(Row.Id, !Data.Pinned); }, Load); }));
              const Title = H("input", { Value: Data.Title });
              const Text = H("textarea", { Value: Data.Text });
              Item.appendChild(Button("Edit", function () {
                if (Edit.On) return;
                Edit.On = true;
                Item.appendChild(Title);
                Item.appendChild(Text);
                Item.appendChild(Button("Save", function () { Try(Ctx, function () { return Ctx.Cloud.Amend(Row.Id, Title.value, Text.value, Data.Files); }, Load); }));
              }));
              Item.appendChild(Button("Delete", function () { Try(Ctx, function () { return Ctx.Cloud.Unpost(Row.Id); }, Load); }));
            }
          }
          List.appendChild(Item);
        });
        if (!Rows.length) List.appendChild(H("div", { Text: "No news yet" }));
      }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    };
    Load();
    const Root = Section("News", List);
    if (Ctx.Admin) {
      const Title = Field("Title");
      const Text = Field("Text", { Tag: "textarea", MaxLength: Shape.Limits.Board });
      const File = Parts.Attach(Ctx, "Public");
      Root.appendChild(Section("Post News (admins only)", Title.Element, Text.Element, File.Element, File.Strip,
        Button("Post", function () {
          Try(Ctx, async function () { return Ctx.Cloud.Post(Title.Input.value, Text.Input.value, await File.Take()); }, function () { Title.Input.value = ""; Text.Input.value = ""; File.Clear(); return Load(); });
        })));
    }
    return Root;
  };

  const Stacks = function (Ctx) {
    const List = H("div", { Class: "List" });
    const Mine = H("div", { Class: "List" });
    const Tag = Field("Filter by tag");
    const Load = function () {
      return Ctx.Cloud.Feed(30, Tag.Input.value.trim() || null).then(function (Rows) {
        Dom.Clear(List);
        Rows.forEach(function (Row) {
          if (Row.Data.Deleted) return;
          List.appendChild(H("div", { Class: "Item" },
            Button(Row.Data.Title, function () { Ctx.Go("Article", Row.Id); }), " ", Row.Data.Subtitle, " ", Parts.Who(Ctx, Row.Data.Author), " ", Row.Data.Tags.join(", ")));
        });
        if (!List.firstChild) List.appendChild(H("div", { Text: "No articles" }));
      }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    };
    Ctx.Cloud.Drafts().then(function (Rows) {
      Rows.forEach(function (Row) {
        if (Row.Data.Deleted) return;
        Mine.appendChild(H("div", { Class: "Item" }, Button(Row.Data.Title + " [" + Row.Data.State + "]", function () { Ctx.Go("Article", Row.Id); })));
      });
      if (!Mine.firstChild) Mine.appendChild(H("div", { Text: "No articles of yours" }));
    }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    Load();
    return Section("Stacks",
      Button("Write an article", function () { Ctx.Go("Write"); }),
      Tag.Element,
      Button("Filter", Load),
      List,
      Section("Yours", Mine));
  };

  const Article = function (Ctx, Id) {
    const Root = Section("Article");
    const Load = function () {
      return Ctx.Cloud.Story(Id).then(function (Found) {
        Dom.Fill(Root, H("h2", { Text: "Article" }));
        if (!Found) {
          Root.appendChild(H("div", { Text: "Article not found" }));
          return;
        }
        const Data = Found.Data;
        Root.appendChild(Button("Back to Stacks", function () { Ctx.Go("Stacks"); }));
        if (Data.Deleted) {
          Root.appendChild(Entry(Ctx, "Articles/" + Id, Data, Load, "Public", null));
          return;
        }
        Root.firstChild.textContent = Data.Title + " [" + Data.State + "]";
        Root.appendChild(H("h3", { Text: Data.Subtitle }));
        const Body = H("div", { Class: "Text", Text: Data.Body });
        Root.appendChild(Entry(Ctx, "Articles/" + Id, Data, Load, "Public", Body));
        if (Data.Cover) Root.appendChild(Parts.Files(Ctx, [Data.Cover]));
        Root.appendChild(H("div", { Text: "Tags: " + Data.Tags.join(", ") }));
        Root.appendChild(Comments(Ctx, "Articles/" + Id, "Public"));
        if (Data.Author === Ctx.Me) {
          Root.appendChild(Button("Edit", function () { Ctx.Go("Write", Id); }));
          Root.appendChild(Button(Data.State === "Published" ? "Unpublish" : "Publish", function () {
            Try(Ctx, function () { return Data.State === "Published" ? Ctx.Cloud.Unpublish(Id) : Ctx.Cloud.Publish(Id); }, Load);
          }));
          Root.appendChild(Button("Delete", function () { Try(Ctx, function () { return Ctx.Cloud.Retract(Id); }, Load); }));
        }
      }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    };
    Load();
    return Root;
  };

  const Write = function (Ctx, Id) {
    const Title = Field("Title");
    const Sub = Field("Subtitle");
    const Body = Field("Body", { Tag: "textarea", MaxLength: Shape.Limits.Article });
    const Tags = Field("Tags, comma separated");
    const Live = Field("Publish now", { Type: "checkbox" });
    const Cover = Parts.Attach(Ctx, "Public");
    let Old = null;
    if (Id) {
      Ctx.Cloud.Story(Id).then(function (Found) {
        if (!Found) return;
        Old = Found.Data;
        Title.Input.value = Old.Title;
        Sub.Input.value = Old.Subtitle;
        Body.Input.value = Old.Body;
        Tags.Input.value = Old.Tags.join(", ");
      });
    }
    return Section(Id ? "Edit article" : "Write an article",
      Title.Element, Sub.Element, Body.Element, Tags.Element,
      H("div", {}, "Cover image ", Cover.Element),
      Id ? null : Live.Element,
      Button("Save", function () {
        Try(Ctx, async function () {
          const Ids = await Cover.Take();
          const Pic = Ids[0] || (Old && Old.Cover) || null;
          if (Id) {
            await Ctx.Cloud.Revise(Id, Title.Input.value, Sub.Input.value, Body.Input.value, Dom.Words(Tags.Input.value), Pic);
            return Id;
          }
          return Ctx.Cloud.Draft(Title.Input.value, Sub.Input.value, Body.Input.value, Dom.Words(Tags.Input.value), Pic, Live.Input.checked);
        }, function (Made) { Ctx.Go("Article", Made); });
      }));
  };

  const Forums = function (Ctx) {
    const List = H("div", { Class: "List" });
    Ctx.Cloud.Forums().then(function (Rows) {
      Rows.forEach(function (Row) {
        List.appendChild(H("div", { Class: "Item" }, Button(Row.Data.Name, function () { Ctx.Go("Forum", Row.Id); }), " ", Row.Data.About, " ", Row.Data.Categories.join(", ")));
      });
      if (!Rows.length) List.appendChild(H("div", { Text: "No forums" }));
    }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    const Root = Section("Forums", List);
    if (Ctx.Admin) {
      const Name = Field("Name");
      const About = Field("About");
      const Cats = Field("Categories, comma separated");
      const Mods = Field("Moderator handles, comma separated");
      Root.appendChild(Section("Create a forum (admins only)", Name.Element, About.Element, Cats.Element, Mods.Element,
        Button("Create", function () {
          Try(Ctx, async function () { return Ctx.Cloud.Forum(Name.Input.value, About.Input.value, Dom.Words(Cats.Input.value), await Handles(Ctx, Mods.Input.value)); }, function (Id) { Ctx.Go("Forum", Id); });
        })));
    }
    return Root;
  };

  const Forum = function (Ctx, Id) {
    const Root = Section("Forum");
    Ctx.Cloud.Hall(Id).then(async function (Found) {
      if (!Found) {
        Root.appendChild(H("div", { Text: "Forum not found" }));
        return;
      }
      const Data = Found.Data;
      Root.firstChild.textContent = Data.Name;
      Root.appendChild(H("div", { Text: Data.About }));
      const Strip = H("div", { Class: "Strip" });
      const List = H("div", { Class: "List" });
      const Show = async function (Category) {
        const Rows = await Ctx.Cloud.Threads(Id, Category);
        Rows.sort(function (One, Two) { return Number(Two.Data.Pinned) - Number(One.Data.Pinned); });
        Dom.Clear(List);
        Rows.forEach(function (Row) {
          if (Row.Data.Deleted) {
            List.appendChild(H("div", { Class: "Item Gone", Text: "(deleted thread)" }));
            return;
          }
          List.appendChild(H("div", { Class: "Item" },
            Button((Row.Data.Pinned ? "📌 " : "") + (Row.Data.Locked ? "🔒 " : "") + Row.Data.Title, function () { Ctx.Go("Thread", Id, Row.Id); }),
            " [", Row.Data.Category, "] ", Parts.Who(Ctx, Row.Data.Author), " ", Row.Data.Replies, " replies"));
        });
        if (!Rows.length) List.appendChild(H("div", { Text: "No threads" }));
      };
      Strip.appendChild(Button("All", function () { Show(null).catch(function (Problem) { Parts.Say(Ctx, Problem); }); }));
      Data.Categories.forEach(function (Name) {
        Strip.appendChild(Button(Name, function () { Show(Name).catch(function (Problem) { Parts.Say(Ctx, Problem); }); }));
      });
      Root.appendChild(Strip);
      Root.appendChild(List);
      await Show(null);
      const Category = Pick(Data.Categories);
      const Title = Field("Title");
      const Text = Field("Text", { Tag: "textarea", MaxLength: Shape.Limits.Thread });
      const Tags = Field("Tags, comma separated");
      Root.appendChild(Section("New thread", Category, Title.Element, Text.Element, Tags.Element,
        Button("Start thread", function () {
          Try(Ctx, function () { return Ctx.Cloud.Thread(Id, Category.value, Title.Input.value, Text.Input.value, Dom.Words(Tags.Input.value)); }, function (Made) { Ctx.Go("Thread", Id, Made); });
        })));
    }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    return Root;
  };

  const Thread = function (Ctx, Forum, Id) {
    const Root = Section("Thread");
    const Path = "Forums/" + Forum + "/Threads/" + Id;
    let Replies = null;
    const Load = async function () {
      const Both = await Promise.all([Ctx.Cloud.Topic(Forum, Id), Ctx.Cloud.Hall(Forum)]);
      if (Replies) {
        Replies.Stop();
        Replies = null;
      }
      Dom.Fill(Root, H("h2", { Text: "Thread" }));
      if (!Both[0] || !Both[1]) {
        Root.appendChild(H("div", { Text: "Thread not found" }));
        return;
      }
      const Data = Both[0].Data;
      const Mod = Ctx.Admin || Both[1].Data.Mods.indexOf(Ctx.Me) !== -1;
      Root.appendChild(Button("Back to forum", function () { Ctx.Go("Forum", Forum); }));
      if (Data.Deleted) {
        Root.appendChild(Entry(Ctx, Path, Data, Load, "Public", null));
        return;
      }
      Root.firstChild.textContent = (Data.Pinned ? "📌 " : "") + (Data.Locked ? "🔒 " : "") + Data.Title + " [" + Data.Category + "]";
      Root.appendChild(Entry(Ctx, Path, Data, Load, "Public", H("div", { Class: "Text", Text: Data.Text })));
      Root.appendChild(H("div", { Text: "Tags: " + Data.Tags.join(", ") }));
      if (Data.Author === Ctx.Me) {
        const Title = H("input", { Value: Data.Title });
        const Text = H("textarea", { Value: Data.Text });
        Root.appendChild(Title);
        Root.appendChild(Text);
        Root.appendChild(Button("Save edit", function () { Try(Ctx, function () { return Ctx.Cloud.Rethread(Forum, Id, Title.value, Text.value, Data.Tags); }, Load); }));
      }
      if (Data.Author === Ctx.Me || Mod) {
        Root.appendChild(Button("Delete thread", function () { Try(Ctx, function () { return Ctx.Cloud.Unthread(Forum, Id); }, Load); }));
      }
      if (Mod) {
        Root.appendChild(Button(Data.Pinned ? "Unpin" : "Pin", function () { Try(Ctx, function () { return Ctx.Cloud.Moderate(Forum, Id, { Pinned: !Data.Pinned }); }, Load); }));
        Root.appendChild(Button(Data.Locked ? "Unlock" : "Lock", function () { Try(Ctx, function () { return Ctx.Cloud.Moderate(Forum, Id, { Locked: !Data.Locked }); }, Load); }));
        const Move = Pick(Both[1].Data.Categories);
        Move.value = Data.Category;
        Root.appendChild(Move);
        Root.appendChild(Button("Move", function () { Try(Ctx, function () { return Ctx.Cloud.Moderate(Forum, Id, { Category: Move.value }); }, Load); }));
      }
      Root.appendChild(H("h3", { Text: Data.Locked ? "Replies (locked)" : "Replies" }));
      Replies = Parts.Feed(Ctx, Ctx.Cloud.Places.Thread(Forum, Id), { Scope: "Public", Moderate: Mod, Hint: "Reply" });
      Root.appendChild(Replies.Element);
    };
    Ctx.Stops.push(function () { if (Replies) Replies.Stop(); });
    Load().catch(function (Problem) { Parts.Say(Ctx, Problem); });
    return Root;
  };

  return { Sups: function (Ctx, Id) { return Sups.Make(Ctx, Id); }, Contacts: function (Ctx) { return Contacts.Make(Ctx.Demo ? Demo.Wrap(Ctx) : Ctx); }, Account: Account, Profile: Profile, Login: Login, Named: Named, Chats: function (Ctx) { return Messages.Make(Ctx.Demo ? Demo.Wrap(Ctx) : Ctx, null); }, Chat: function (Ctx, Id) { return Messages.Make(Ctx.Demo ? Demo.Wrap(Ctx) : Ctx, Id); }, Servers: Servers, Server: Server, Channel: Channel, Board: Board, Stacks: Stacks, Article: Article, Write: Write, Forums: Forums, Forum: Forum, Thread: Thread, Me: function (Ctx) { return Settings.Make(Ctx); } };
})();

if (typeof module !== "undefined") module.exports = Screens;
