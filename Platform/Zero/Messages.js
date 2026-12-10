const Messages = (function () {
  const H = Dom.Make;
  const Emojis = ["👍", "❤️", "😂", "🔥", "🎉", "😮"];

  const Handles = async function (Ctx, Text) {
    const Uids = [];
    for (const Handle of Dom.Words(Text)) {
      const Uid = await Ctx.Cloud.Find(Handle.replace(/^@/, ""));
      if (!Uid) throw new Error("No such handle: " + Handle);
      Uids.push(Uid);
    }
    return Uids;
  };

  const Other = function (Ctx, Data) {
    return Data.Kind === "Direct" ? Data.Members.find(function (Uid) { return Uid !== Ctx.Me; }) : null;
  };

  let Drawn = null;

  const Look = function (Ctx, Id, Data) {
    return Parts.Room(Ctx, Id, Data);
  };

  const Count = function (Data) {
    if (Data.Kind === "Team") return "Updates From Sup";
    return Data.Members.length + (Data.Members.length === 1 ? " Member" : " Members");
  };

  const Name = function (Ctx, Data) {
    const Uid = Other(Ctx, Data);
    return Uid ? Parts.Who(Ctx, Uid, true) : H("span", { Text: Data.Name });
  };

  const Windows = { Edit: 15 * 60000, Erase: 60 * 3600000 };

  const Clock = function (At) {
    return At ? new Date(At).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "";
  };

  const Day = function (At) {
    const Then = new Date(At || Date.now());
    const Start = function (Date2) { return new Date(Date2.getFullYear(), Date2.getMonth(), Date2.getDate()).getTime(); };
    const Gap = Math.round((Start(new Date()) - Start(Then)) / 86400000);
    if (Gap <= 0) return "Today";
    if (Gap === 1) return "Yesterday";
    if (Gap < 7) return Then.toLocaleDateString([], { weekday: "long" });
    return Then.toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" });
  };

  const Alone = function (Text) {
    const Bare = String(Text || "").replace(/\s/g, "");
    return Bare.length > 0 && Array.from(Bare).length <= 8 && /^(\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f)+$/u.test(Bare);
  };

  const Linked = function (Text) {
    return H("span", { Class: "Text" }, String(Text || "").split(/(https?:\/\/[^\s]+)/g).map(function (Part, Index) {
      return Index % 2 ? H("a", { Href: Part, Text: Part, Target: "_blank", Rel: "noopener noreferrer" }) : Part;
    }));
  };

  const All2 = function (Root) {
    const Found = [];
    const Walk = function (Node) {
      Array.prototype.forEach.call(Node.children || [], function (Kid) { Found.push(Kid); Walk(Kid); });
    };
    Walk(Root);
    return Found;
  };

  const Hidden = function (Ctx) {
    try {
      return new Set(JSON.parse(localStorage.getItem("SupHidden:" + Ctx.Me) || "[]"));
    } catch (Problem) {
      return new Set();
    }
  };

  const Gap = 15 * 60000;

  const Hide = function (Ctx, Kept, Path) {
    Kept.add(Path);
    try {
      localStorage.setItem("SupHidden:" + Ctx.Me, JSON.stringify(Array.from(Kept)));
    } catch (Problem) {}
  };

  const Stamp = function (Row) {
    return Number(new Date(Row.Data.Updated)) || 0;
  };

  const Order = function (Row) {
    return Model.Order(Row);
  };

  const When = function (Row) {
    if (!Row.Data.Last) return "";
    const At = Stamp(Row);
    const Said = Day(At);
    if (Said === "Today") return Clock(At);
    if (Said === "Yesterday") return Said;
    const Then = new Date(At);
    return Date.now() - At < 6 * 86400000 ? Then.toLocaleDateString([], { weekday: "short" }) : Then.toLocaleDateString([], { month: "short", day: "numeric" });
  };

  const Welcome = [
    "Welcome to Sup 👋",
    "Sup is for you and your people. A DM is you and one friend, and a GC is a group of up to " + Model.Limits.Members + ".",
    "Add friends by their username: tap the people button next to New Chat.",
    "Tap the camera to send a Sup, a photo that disappears once it's been seen. Send one from any chat with the camera button next to the message box.",
    "React, reply, edit and send files right in the chat. Updates from Sup show up here."
  ];

  const Brief = function (Row, Kind) {
    if (!Row) return Kind === "Team" ? Welcome[0] : "No Messages Yet";
    if (Row.Data.Deleted) return "This Message Was Deleted";
    return Row.Data.Text || "Attachment";
  };

  const Make = function (Ctx, Start) {
    const Seen = Ctx.Seen || { Get: function () { return 0; }, Mark: function () {} };
    const State = { Rows: [], Id: null, Stop: null, Group: false, Last: {}, Asking: {}, Member: null };
    const Root = H("div", { Class: "Chats3 Mail" });

    const Plus = H("button", { Class: "Icon6", Type: "button", AriaLabel: "New Chat", Html: Icons.Pencil });
    const Pals = H("button", { Class: "Icon6", Type: "button", AriaLabel: "Friends", Html: Icons.Contacts, Click: function () { Ctx.Go("Contacts"); } });
    const Search = H("input", { Class: "Search6", Type: "search", Placeholder: "Search", AriaLabel: "Search" });
    const Seek = H("label", { Class: "Seek6" }, H("span", { Class: "Lens6", Html: Icons.Search }), Search);
    const Top = H("div", { Class: "Top6 Bar6" }, Seek, Pals, Plus);

    const DM = H("button", { Class: "Tab On", Type: "button", Text: "DM" });
    const GC = H("button", { Class: "Tab", Type: "button", Text: "GC" });
    const Handle = Parts.Field("Handle", { Placeholder: "Handle", Bare: true });
    const Title = Parts.Field("GC name", { Bare: true });
    const Crowd = Parts.Field("Handles, comma separated", { Bare: true });
    const Single = H("div", { Class: "Fold" }, H("div", { Class: "Inner" }, Handle.Element));
    const Many = H("div", { Class: "Fold Shut" }, H("div", { Class: "Inner" }, Title.Element, Crowd.Element));
    const WordA = H("span", { Class: "Word On", Text: "Open" });
    const WordB = H("span", { Class: "Word", Text: "Create" });
    const Go = H("button", { Class: "Go", Type: "button", AriaLabel: "Open" }, WordA, WordB);
    const Form = H("div", { Class: "Fold Shut" }, H("div", { Class: "Inner" }, H("div", { Class: "Tabs" }, DM, GC), Single, Many, Go));

    const Mode = function (Group) {
      State.Group = Group;
      DM.className = Group ? "Tab" : "Tab On";
      GC.className = Group ? "Tab On" : "Tab";
      Single.className = Group ? "Fold Shut" : "Fold";
      Many.className = Group ? "Fold" : "Fold Shut";
      WordA.className = Group ? "Word" : "Word On";
      WordB.className = Group ? "Word On" : "Word";
      Go.ariaLabel = Group ? "Create" : "Open";
    };
    DM.addEventListener("click", function () { Mode(false); });
    GC.addEventListener("click", function () { Mode(true); });
    Plus.addEventListener("click", function () {
      const Shut = Form.className === "Fold Shut";
      Form.className = Shut ? "Fold" : "Fold Shut";
      Plus.className = Shut ? "Icon6 On" : "Icon6";
    });

    const Rows = H("div", { Class: "Convos" });
    Parts.Glide(Rows);
    const Stories = H("div", { Class: "Stories8 Fold Shut" }, H("div", { Class: "Inner Ring8" }));
    const Viewer = H("div", { Class: "Viewer" });
    const Close = function () {
      Viewer.className = "Viewer";
      Ring();
    };
    Viewer.addEventListener("click", function (Event) { if (Event.target === Viewer) Close(); });
    Viewer.addEventListener("keydown", function (Event) { if (Event.key === "Escape") Close(); });
    const Ring = function () {
      if (!Ctx.Cloud.Waiting) return;
      Ctx.Cloud.Waiting().then(function (Found) {
        const People = [];
        Found.forEach(function (Row) {
          const Have = People.find(function (Each) { return Each.Author === Row.Data.Author; });
          if (Have) Have.Rows.push(Row);
          else People.push({ Author: Row.Data.Author, Rows: [Row] });
        });
        Dom.Fill(Stories.firstChild, People.map(function (Person) {
          return H("button", { Class: "Story8", Type: "button", AriaLabel: "Sups", Click: function () {
            const Row = Person.Rows[Person.Rows.length - 1];
            Parts.Try(Ctx, function () { return Ctx.Cloud.Peek(Row.Chat, Row.Id); }, function (Seen) {
              if (!Seen) {
                Ctx.Fail("Gone");
                Ring();
                return;
              }
              Sups.Show(Ctx, Viewer, Seen, Close, Row.Room && Row.Room.Kind === "Team" ? null : function () {
                Close();
                State.Reply = { Chat: Row.Chat, Author: Seen.Author };
                Open(Row.Chat);
              });
            });
          } }, H("span", { Class: "Halo8" }, Parts.Face(Ctx, Person.Author)));
        }));
        Stories.className = People.length ? "Stories8 Fold" : "Stories8 Fold Shut";
      }).catch(function () {});
    };
    Ring();
    const Inbox = H("section", { Class: "Pane Inbox" }, Top, Form, Stories, Rows);
    const Holder = H("section", { Class: "Pane Thread" });
    const Card = H("section", { Class: "Pane Side2" });
    const Drawer = H("div", { Class: "Drawer" }, Card);
    const Split = H("div", { Class: "Split" }, Holder, Drawer);
    const Toggles = [];
    const Slide = function (On) {
      Drawn = On ? State.Id : null;
      Split.className = On ? "Split Open" : "Split";
      Toggles.forEach(function (Each) { Each.className = On ? "Who2 On" : "Who2"; });
    };

    const Empty = function (Words) {
      return H("div", { Class: "Hollow2 Fresh", Text: Words });
    };
    Dom.Fill(Holder, Empty("Pick a Chat"));

    const Sift = function () {
      const Wanted = Search.value.trim().toLowerCase();
      Array.prototype.forEach.call(Rows.children, function (Item) {
        if (String(Item.className).indexOf("Convo") === -1) return;
        Item.className = Item.className.replace(/ Gone6/g, "") + (Wanted && String(Item.textContent).toLowerCase().indexOf(Wanted) === -1 ? " Gone6" : "");
      });
    };
    Search.addEventListener("input", Sift);

    let Listed = new Map();
    const Draw = function () {
      const Next = new Map();
      const Out = State.Rows.map(function (Row) {
        const Unread = Row.Id !== State.Id && Boolean(Row.Data.Last) && Stamp(Row) > Seen.Get(Row.Id);
        const Sig = JSON.stringify([Row.Data, Row.Id === State.Id, Unread, When(Row)]);
        const Had = Listed.get(Row.Id);
        const Kept = Had && Had.Sig === Sig ? Had : null;
        const Line = Kept ? Kept.Line : H("span", { Class: "Prev", Text: Had ? Had.Line.textContent : "" });
        if (Row.Id in State.Last) Line.textContent = Brief(State.Last[Row.Id], Row.Data.Kind);
        if (!(Row.Id in State.Last) && !State.Asking[Row.Id]) {
          State.Asking[Row.Id] = true;
          Ctx.Cloud.Messages(Ctx.Cloud.Places.Chat(Row.Id), 1).then(function (Found) {
            State.Last[Row.Id] = Found[0] || null;
            const Now2 = Listed.get(Row.Id);
            if (Now2) Now2.Line.textContent = Brief(State.Last[Row.Id], Row.Data.Kind);
          }).catch(function () {}).then(function () { delete State.Asking[Row.Id]; });
        }
        if (Kept) {
          Next.set(Row.Id, Kept);
          return Kept.Node;
        }
        const Room = JSON.stringify([Row.Data.Kind, Row.Data.Emoji, Row.Data.Members, Row.Data.Name]);
        const Same = Had && Had.Room === Room;
        const Face = Same ? Had.Face : Look(Ctx, Row.Id, Row.Data);
        const Title = Same ? Had.Title : H("span", { Class: "Big" }, Name(Ctx, Row.Data));
        const Node = H("button", { Class: "Convo" + (Row.Id === State.Id ? " On" : "") + (Unread ? " New6" : ""), Type: "button", Click: function () { Open(Row.Id); } },
          Face,
          H("span", { Class: "Whose" },
            H("span", { Class: "Line6" }, Title, H("span", { Class: "When6", Text: When(Row) })),
            H("span", { Class: "Line6" }, Line, Unread ? H("span", { Class: "Dot6", AriaLabel: "Unread" }) : null)));
        Next.set(Row.Id, { Sig: Sig, Node: Node, Line: Line, Face: Face, Title: Title, Room: Room });
        return Node;
      });
      Listed = Next;
      if (!State.Rows.length) Out.push(State.None || (State.None = H("div", { Class: "Hollow", Text: "No Chats Yet" })));
      Dom.Patch(Rows, Out);
      Sift();
    };

    const Merge = function (Found) {
      let Changed = false;
      Found.forEach(function (Row) {
        const Have = State.Rows.find(function (Each) { return Each.Id === Row.Id; });
        if (!Have) {
          State.Rows.push(Row);
          Changed = true;
        } else if (Stamp(Have) !== Stamp(Row) || Have.Data.Last !== Row.Data.Last) {
          Have.Data = Row.Data;
          if (Row.Id !== State.Id) delete State.Last[Row.Id];
          Changed = true;
        }
      });
      if (!Changed) return;
      State.Rows.sort(function (A, B) { return Order(B) - Order(A); });
      Draw();
    };

    const Reload = function () {
      return Ctx.Cloud.Inbox().then(function (Found) {
        State.Rows = Found;
        Draw();
        if (Ctx.Follow && !State.Following) {
          State.Following = true;
          Ctx.Stops.push(Ctx.Follow(Merge));
        }
        if (!Found.length && !State.Id) Dom.Clear(Holder);
      }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    };

    const Raise = function (Id) {
      const Row = State.Rows.find(function (Each) { return Each.Id === Id; });
      if (!Row) return;
      Row.Data = Object.assign({}, Row.Data, { Updated: Date.now(), Last: Row.Data.Last || "Sent" });
      State.Rows = [Row].concat(State.Rows.filter(function (Each) { return Each !== Row; }));
      Draw();
    };

    const Unsnap = function () {
      const Open = State.Lens;
      if (!Open) return;
      State.Lens = null;
      Open.Lens.Stop();
      Open.Over.className = "Snap8";
      setTimeout(function () { if (Array.prototype.indexOf.call(Holder.children, Open.Over) >= 0) Holder.removeChild(Open.Over); }, 260);
    };

    const Snap = function (Id, Reply) {
      if (State.Lens) return;
      const Over = H("div", { Class: "Snap8", TabIndex: -1, AriaLabel: "Camera", Role: "dialog" });
      const Lens = Sups.Lens(Ctx, { Preset: Id, Reply: Reply || null, Done: function () { Unsnap(); } });
      State.Lens = { Over: Over, Lens: Lens };
      Over.addEventListener("keydown", function (Event) { if (Event.key === "Escape") Unsnap(); });
      Over.addEventListener("click", function (Event) { if (Event.target === Over) Unsnap(); });
      Over.appendChild(Lens.Stage);
      Holder.appendChild(Over);
      if (Over.focus) Over.focus();
      setTimeout(function () { if (State.Lens && State.Lens.Over === Over) Over.className = "Snap8 Open"; }, 20);
    };

    const Halt = function () {
      Unsnap();
      if (State.Stop) State.Stop();
      State.Stop = null;
      if (State.Id) Seen.Mark(State.Id);
    };
    Ctx.Stops.push(Halt);

    const Acts = Model.Acts.filter(function (Name2) { return Name2 !== "Calls" || Boolean(Ctx.Calls); });
    const Titles = { Send: "Send Messages", React: "React", Files: "Send Files", Sups: "Send Sups", Calls: "Start Calls", Add: "Add People", Remove: "Remove People", Edit: "Edit Name And Photo", Delete: "Delete Anyone's Messages", Promote: "Make Admins" };

    const Info = function (Id, Data) {
      const Everyone = Data.Kind === "Team";
      const Group = Data.Kind === "Group";
      const Owner = Group && Data.Owner === Ctx.Me;
      const May = function (Act) { return Group && Model.Can(Data, Ctx.Me, Act); };
      const Admins = Data.Admins || [];
      const Role = function (Uid) { return Group && Data.Owner === Uid ? "Owner" : Group && Admins.indexOf(Uid) !== -1 ? "Admin" : null; };
      const Pill = function (Text, Work, Hot) { return H("button", { Class: "Pill Soft" + (Hot ? " Hot3" : ""), Type: "button", Text: Text, Click: Work }); };
      const Redo = function () { Ctx.Redo(); };
      const Act = function (Work) { return function () { Parts.Try(Ctx, Work, Redo); }; };
      const Close = H("button", { Class: "Square", Type: "button", AriaLabel: "Close", Html: Icons.Close, Click: function () { Slide(false); } });
      const Head = H("div", { Class: "Row Head3" }, Look(Ctx, Id, Data), H("div", { Class: "Whose Grow" }, H("div", { Class: "Words" }, Name(Ctx, Data)), H("div", { Class: "Small", Text: Count(Data) })), Close);
      const Block = function (Title, Body, Hint) { return H("div", { Class: "Group2" }, H("div", { Class: "Cap", Text: Title }), Body, Hint ? H("div", { Class: "Hint8", Text: Hint }) : null); };

      const People = H("div", { Class: "Blocks" }, Data.Members.slice().sort(function (A, B) {
        const Rank = function (Uid) { return Role(Uid) === "Owner" ? 0 : Role(Uid) === "Admin" ? 1 : 2; };
        return Rank(A) - Rank(B);
      }).map(function (Uid) {
        const About = H("span", { Class: "Small Cut", Text: "" });
        Ctx.People[Uid] = Ctx.People[Uid] || Ctx.Cloud.Person(Uid).catch(function () { return null; });
        Ctx.People[Uid].then(function (Found) { if (Found) About.textContent = "@" + Found.Handle + (Found.Bio ? " · " + Found.Bio : ""); });
        const Tag = Role(Uid);
        const Moves = [];
        if (Group && Uid !== Ctx.Me && Uid !== Data.Owner) {
          if (May("Promote")) Moves.push(Tag === "Admin" ? Pill("Remove Admin", Act(function () { return Ctx.Cloud.Demote(Id, Uid); })) : Pill("Make Admin", Act(function () { return Ctx.Cloud.Promote(Id, Uid); })));
          if (Owner) Moves.push(Pill("Make Owner", Act(function () { return Ctx.Cloud.Hand(Id, Uid); })));
          if (May("Remove") && (Owner || Tag !== "Admin")) Moves.push(Pill("Remove", Act(function () { return Ctx.Cloud.Exclude(Id, Uid); }), true));
        }
        if (!Group && !Everyone && Uid !== Ctx.Me) Moves.push(Pill("Block", function () { Parts.Try(Ctx, function () { return Ctx.Cloud.Block(Uid); }, function () { Ctx.Say("Blocked"); }); }, true));
        const Words = H("span", { Class: "Whose Grow" }, H("span", { Class: "Big" }, Uid === Ctx.Me ? H("span", { Text: "You" }) : Parts.Who(Ctx, Uid, true), Tag ? H("span", { Class: "Tag2" + (Tag === "Owner" ? " Gold8" : " Mint8"), Text: Tag }) : null), About);
        if (!Moves.length) return H("div", { Class: "Member" }, H("div", { Class: "Line Person" }, Parts.Face(Ctx, Uid), Words));
        const Fold = H("div", { Class: State.Member === Uid ? "Fold" : "Fold Shut" }, H("div", { Class: "Inner Moves" }, Moves));
        const Chev = H("span", { Class: "Chev", Html: Icons.Chevron });
        const Line = H("button", { Class: State.Member === Uid ? "Line Person Opens On" : "Line Person Opens", Type: "button", AriaLabel: "Manage", AriaExpanded: State.Member === Uid ? "true" : "false" }, Parts.Face(Ctx, Uid), Words, Chev);
        Line.addEventListener("click", function () {
          const Opening = State.Member !== Uid;
          State.Member = Opening ? Uid : null;
          All2(People).forEach(function (Each) {
            const Kind = String(Each.className);
            if (Kind.indexOf("Opens") !== -1) {
              Each.className = "Line Person Opens";
              Each.ariaExpanded = "false";
            }
            if (Kind === "Fold") Each.className = "Fold Shut";
          });
          if (Opening) {
            Line.className = "Line Person Opens On";
            Line.ariaExpanded = "true";
            Fold.className = "Fold";
          }
        });
        return H("div", { Class: "Member" }, Line, Fold);
      }));

      const Parts2 = [Head];
      if (Everyone) Parts2.push(Block("About", H("div", { Class: "Bio2", Text: "Updates from Sup, sent to everyone. Only Team Sup can send here, and you can't leave it." })));
      else Parts2.push(Block(Group ? "Members · " + Data.Members.length : "People", People, Group && (May("Promote") || May("Remove") || Owner) ? "Tap Someone To Manage Them." : null));

      if (Group && May("Add")) {
        const Add = Parts.Field("Add People", { Placeholder: "Usernames, Comma Separated", Bare: true });
        Parts2.push(Block("Add People", H("div", { Class: "Panel2" }, Add.Element, H("div", { Class: "Row Ends" }, Pill("Add", Act(async function () { return Ctx.Cloud.Invite(Id, await Handles(Ctx, Add.Input.value)); }))))));
      }

      if (Group && May("Edit")) {
        const Shot = Parts.Photo(Data.Emoji);
        const Pick = Parts.Chooser(Shot ? null : Parts.Glyph(Id, Data.Emoji), function (Glyph) { Parts.Try(Ctx, function () { return Ctx.Cloud.Restyle(Id, Glyph); }, Redo); });
        const Swap = H("button", { Class: "Line Change", Type: "button", AriaLabel: "Change Emoji" }, Parts.Room(Ctx, Id, Data), H("span", { Class: "Grow", Text: "GC Emoji" }), H("span", { Class: "Small", Text: "Change" }));
        Swap.addEventListener("click", function () { Swap.className = Pick.Toggle() ? "Line Change On" : "Line Change"; });
        const Tools = Ctx.Gear || {};
        const Chosen = H("input", { Type: "file", Accept: "image/*", Class: "Hidden2" });
        Chosen.addEventListener("change", function () {
          const File = Chosen.files && Chosen.files[0];
          if (!File) return;
          Parts.Try(Ctx, async function () {
            const Bytes = Tools.Square ? await Tools.Square(File) : await Settings.Square(File);
            const Hash = typeof createImageBitmap === "function" ? await Guard.Fingerprint(new Blob([Bytes])).catch(function () { return null; }) : null;
            return Ctx.Cloud.Repicture(Id, Bytes, "image/jpeg", Hash);
          }, function () {
            Ctx.Say("GC Photo Updated");
            Redo();
          });
        });
        const Snap2 = H("div", { Class: "Row Ends" },
          Pill(Shot ? "Replace Photo" : "Upload Photo", function () { Chosen.click(); }),
          Shot ? Pill("Remove Photo", Act(function () { return Ctx.Cloud.Restyle(Id, Parts.Glyph(Id, null)); })) : null,
          Chosen);
        const Rename = Parts.Field("Rename", { Placeholder: Data.Name || "GC Name", Bare: true });
        Parts2.push(Block("GC Info", H("div", { Class: "Panel2" },
          Swap, Pick.Element, Snap2,
          Rename.Element, H("div", { Class: "Row Ends" }, Pill("Rename", Act(function () { return Ctx.Cloud.Rename(Id, Rename.Input.value); }))))));
      }

      const Rule = function (Text, Who) { return H("div", { Class: "Line Rule2" }, H("span", { Class: "Grow", Text: Text }), H("span", { Class: "Tag2", Text: Who })); };
      if (Everyone) Parts2.push(Block("Permissions", H("div", { Class: "Blocks" }, Rule("Read", "Everyone"), Rule("Send, Edit, Delete", "Team Sup"), Rule("Leave", "Nobody"))));
      else if (!Group) Parts2.push(Block("Permissions", H("div", { Class: "Blocks" }, Rule("Send, React, Reply", "Both"), Rule("Edit Or Delete Own Messages", "Both"), Rule("Block", "Either"))));
      else if (Owner) {
        const Switch = function (Who, Name2) {
          const Level = Model.Allowed(Data, Name2);
          const On = Who === "Members" ? Level === "Everyone" : Level !== "Owner";
          const Next = Who === "Members" ? (On ? "Admins" : "Everyone") : (On ? "Owner" : "Admins");
          const Knob = H("button", { Class: On ? "Switch8 On" : "Switch8", Type: "button", Role: "switch", AriaChecked: On ? "true" : "false", AriaLabel: Who + " Can " + Titles[Name2] });
          Knob.addEventListener("click", function () {
            Knob.className = On ? "Switch8" : "Switch8 On";
            Parts.Try(Ctx, function () {
              return Ctx.Cloud.Permit(Id, Name2, Next).catch(function (Problem) {
                Knob.className = On ? "Switch8 On" : "Switch8";
                throw Problem;
              });
            }, Redo);
          });
          return H("div", { Class: "Line Rule2 Toggle8" }, H("span", { Class: "Grow", Text: Titles[Name2] }), Knob);
        };
        Parts2.push(Block("Members Can", H("div", { Class: "Blocks" }, Acts.map(function (Name2) { return Switch("Members", Name2); })), "Turning One On Here Turns It On For Admins Too."));
        Parts2.push(Block("Admins Can", H("div", { Class: "Blocks" }, Acts.map(function (Name2) { return Switch("Admins", Name2); })), "You Can Always Do Everything. Only You Change Permissions."));
      } else {
        const Word = { Everyone: "Everyone", Admins: "Admins", Owner: "Owner" };
        Parts2.push(Block("Permissions", H("div", { Class: "Blocks" }, Acts.map(function (Name2) { return Rule(Titles[Name2], Word[Model.Allowed(Data, Name2)]); }).concat([Rule("Change Permissions", "Owner"), Rule("Leave", "Everyone But The Owner")])), Role(Ctx.Me) === "Admin" ? "You're An Admin Here." : null));
      }
      if (Group && !Owner) Parts2.push(H("div", { Class: "Row Ends" }, Pill("Leave GC", function () { Parts.Try(Ctx, function () { return Ctx.Cloud.Leave(Id); }, function () { Slide(false); Ctx.Go("Chats"); }); }, true)));
      Dom.Fill(Card, H("div", { Class: "Body2" }, Parts2));
    };

    const Thread = function (Id, Data) {
      const Place = Ctx.Cloud.Places.Chat(Id);
      const Before = Seen.Get(Id);
      const Everyone = Data.Kind === "Team";
      const Quiet = Data.Kind === "Team" && !Ctx.Admin;
      const Group = Data.Kind !== "Direct";
      const May = function (Act) { return Model.Can(Data, Ctx.Me, Act); };
      const Boss = (Data.Kind === "Group" && May("Delete")) || (Everyone && Boolean(Ctx.Admin));
      const Muted = Data.Kind === "Group" && !May("Send");
      const Others = Data.Members.filter(function (Uid) { return Uid !== Ctx.Me; });
      const Lane2 = Ctx.Cloud.Reads || Everyone ? null : Parts.Lane(Ctx, Id, Data).catch(function () { return null; });
      let Built = new Map();
      const State2 = { Rows: [], Pending: [], Reads: {}, Reply: null, Edit: null, Open: null, Menu: null, Count: 50, Fresh: 0, Marked: 0, Hidden: Hidden(Ctx) };
      const Stream = H("div", { Class: "Stream" });
      const Scroll = H("div", { Class: "Scroll" }, Stream);
      Parts.Glide(Scroll);
      const Tally = H("span", { Class: "Tally" });
      const Down = H("button", { Class: "Down", Type: "button", AriaLabel: "Latest", Html: Icons.Down }, Tally);
      const Field2 = H("div", { Class: "Field3" }, Scroll, Down);
      const Note = H("div", { Class: "Cite Fold Shut" }, H("div", { Class: "Inner" }));
      const Box = H("textarea", { Class: "Compose", Placeholder: "Message", MaxLength: Place.Limit, AriaLabel: "Message", Rows: 1 });
      const File = Parts.Attach(Ctx, "Chat/" + Id);
      const Okay = H("span", { Class: "Okay", Html: Icons.Check });
      const Send = H("button", { Class: "Send", Type: "button", AriaLabel: "Send" }, H("span", { Class: "Arrow", Html: Icons.Up }), Okay);
      const Clip = H("label", { Class: "Pick2", AriaLabel: "Attach" }, H("span", { Class: "Clip", Html: Icons.Clip }), File.Element);
      const Smiley = H("button", { Class: "Pick2", Type: "button", AriaLabel: "Emoji", Html: Icons.Smile });
      const Tray = H("div", { Class: "Fold Shut Tray" }, H("div", { Class: "Inner Glyphs" }, Parts.Glyphs.concat(Emojis).filter(function (Each, Index, All) { return All.indexOf(Each) === Index; }).map(function (Each) {
        return H("button", { Class: "Glyph", Type: "button", Text: Each, AriaLabel: "Insert " + Each, Click: function () { Box.value += Each; Grow(); if (Box.focus) Box.focus(); } });
      })));
      const Shoot = Everyone || !May("Sups") ? null : H("button", { Class: "Pick2", Type: "button", AriaLabel: "Send A Sup", Html: Icons.Camera, Click: function () { Snap(Id); } });
      const Bar = H("div", { Class: "Reply Bar2" }, Smiley, May("Files") ? Clip : null, Shoot, Box, Send);
      const Mine = function (Row) { return Row.Data.Author === Ctx.Me; };
      const Rows = function () { return State2.Rows.slice().reverse().concat(State2.Pending); };
      const Find = function (Key) { return State2.Rows.find(function (Row) { return Row.Id === Key; }); };

      const Grow = function () {
        Box.style.height = "auto";
        Box.style.height = Math.min(Box.scrollHeight || 36, 132) + "px";
      };
      Box.addEventListener("input", Grow);
      Smiley.addEventListener("click", function () {
        Tray.className = Tray.className === "Fold Shut Tray" ? "Fold Tray" : "Fold Shut Tray";
        Smiley.className = Tray.className === "Fold Tray" ? "Pick2 On" : "Pick2";
      });

      const Near = function () { return Scroll.scrollHeight - Scroll.scrollTop - Scroll.clientHeight < 120; };
      const Bottom = function () { Scroll.scrollTop = Scroll.scrollHeight; State2.Fresh = 0; Tally.textContent = ""; Down.className = "Down"; };
      const Clear = function () {
        if (State2.Cleared) return;
        State2.Cleared = true;
        Show();
      };
      Down.addEventListener("click", function () { Bottom(); Clear(); });
      ["wheel", "touchstart", "keydown", "pointerdown"].forEach(function (Name) { Scroll.addEventListener(Name, function () { State2.User = true; }); });
      Scroll.addEventListener("scroll", function () {
        if (Near() && State2.User) Clear();
        if (Near()) {
          State2.Fresh = 0;
          Tally.textContent = "";
          Down.className = "Down";
        } else Down.className = "Down On";
        if (Scroll.scrollTop < 40 && State2.Rows.length >= State2.Count) More();
      });

      const Mark = function () {
        Seen.Mark(Id);
        const Newest = State2.Rows.find(function (Row) { return !Mine(Row); });
        if (!Newest || !Newest.Data.At || Newest.Data.At <= State2.Marked) return;
        State2.Marked = Newest.Data.At;
        const At = Math.floor(Newest.Data.At);
        if (Lane2) Lane2.then(function (Room) { if (Room) return Room.Send("Seen", At); }).catch(function () {});
      };

      const Cite = function (Kind, Row) {
        const Inner = Note.firstChild;
        if (!Kind) {
          Dom.Clear(Inner);
          Note.className = "Cite Fold Shut";
          return;
        }
        const Who = Kind === "Edit" ? H("span", { Text: "Editing Message" }) : (Mine(Row) ? H("span", { Text: "You" }) : Parts.Who(Ctx, Row.Data.Author, true));
        Dom.Fill(Inner, H("div", { Class: "Quote2 Still3" + (Kind === "Edit" ? " Edit4" : "") }, H("span", { Class: "Who3 Ink" + Parts.Hue(Row.Data.Author) }, Who), H("span", { Class: "Gist", Text: Brief(Row) })),
          H("button", { Class: "Square Small2", Type: "button", AriaLabel: "Cancel", Html: Icons.Close, Click: Quit }));
        Note.className = "Cite Fold";
      };

      const Quit = function () {
        if (State2.Edit) Box.value = "";
        State2.Reply = null;
        State2.Edit = null;
        Cite(null);
        Grow();
      };

      const Begin = function (Row) {
        State2.Reply = null;
        State2.Edit = Row.Id;
        Box.value = Row.Data.Text;
        Cite("Edit", Row);
        Grow();
        if (Box.focus) Box.focus();
      };

      const Answer = function (Row) {
        State2.Edit = null;
        State2.Reply = Row.Id;
        Cite("Reply", Row);
        if (Box.focus) Box.focus();
      };

      const Ticks = function (Row) {
        if (Row.Data.Pending) return H("span", { Class: "Tick3", AriaLabel: "Sending", Html: Icons.Clock });
        const Read = Others.length && Others.every(function (Uid) { return (State2.Reads[Uid] || 0) >= (Row.Data.At || 0); });
        return Read ? H("span", { Class: "Tick3 Read", AriaLabel: "Read", Html: Icons.Twice }) : H("span", { Class: "Tick3", AriaLabel: "Sent", Html: Icons.Check });
      };

      const Under = function (Row, Newest) {
        const Edited = Row.Data.Edited && !Row.Data.Deleted;
        const Status = Newest && !Row.Data.Deleted;
        if (!Edited && !Status) return null;
        const Word = Row.Data.Pending ? "Sending" : Ticks(Row).ariaLabel;
        return H("div", { Class: "Under8" }, Edited ? H("span", { Text: "Edited" }) : null, Edited && Status ? H("span", { Text: "·" }) : null, Status ? Ticks(Row) : null, Status ? H("span", { Text: Word }) : null);
      };

      const Jump = function (Key) {
        const Target = All2(Stream).find(function (Item) { return Item.Key === Key; });
        if (!Target) return;
        if (Target.scrollIntoView) Target.scrollIntoView({ block: "center", behavior: "smooth" });
        Target.className += " Flash";
        setTimeout(function () { Target.className = Target.className.replace(" Flash", ""); }, 1200);
      };

      const Menu = function (Row, Path) {
        const Items = Quiet || Muted ? [] : [H("button", { Class: "Item2", Type: "button", Text: "Reply", Click: function () { Shut(); Answer(Row); } })];
        if (Row.Data.Text) Items.push(H("button", { Class: "Item2", Type: "button", Text: "Copy", Click: function () {
          Shut();
          Parts.Try(Ctx, function () { return navigator.clipboard.writeText(Row.Data.Text); }, function () { Ctx.Say("Copied"); });
        } }));
        if (Mine(Row) && Date.now() - Row.Data.At < Windows.Edit) Items.push(H("button", { Class: "Item2", Type: "button", Text: "Edit", Click: function () { Shut(); Begin(Row); } }));
        if ((Mine(Row) && Date.now() - Row.Data.At < Windows.Erase) || Boss) Items.push(H("button", { Class: "Item2 Hot2", Type: "button", Text: "Delete For Everyone", Click: function () { Shut(); Parts.Try(Ctx, function () { return Ctx.Cloud.Erase(Path); }); } }));
        Items.push(H("button", { Class: "Item2", Type: "button", Text: "Delete For Me", Click: function () { Shut(); Hide(Ctx, State2.Hidden, Path); Show(); } }));
        return Items;
      };

      const Shut = function () {
        State2.Open = null;
        State2.Menu = null;
        All2(Stream).forEach(function (Item) {
          if (Item.className === "Fold Pop") Item.className = "Fold Pop Shut";
          if (Item.className === "Fold Menu3") Item.className = "Fold Menu3 Shut";
        });
      };

      const Show = function () {
        const Stick = Near() || !Scroll.scrollTop;
        const List = Rows().filter(function (Row) { return !State2.Hidden.has(Place.Messages + "/" + Row.Id); });
        const Out = [];
        const Next = new Map();
        const Hold = function (Key, Make) {
          const Had = Built.get(Key);
          const Node = Had ? Had.Node : Make();
          Next.set(Key, { Sig: Key, Node: Node });
          return Node;
        };
        let Day2 = "";
        let Split2 = false;
        const Newest = List.slice().reverse().find(function (Row) { return Mine(Row) && !Row.Data.Deleted; });
        List.forEach(function (Row, Index) {
          const Data2 = Row.Data;
          const Path = Place.Messages + "/" + Row.Id;
          const Own = Mine(Row);
          const Before2 = List[Index - 1];
          const After = List[Index + 1];
          const Today2 = Day(Data2.At);
          if (Today2 !== Day2) {
            const Label2 = Today2 + " " + Clock(Data2.At);
            Out.push(Hold("D|" + Label2, function () { return H("div", { Class: "Day2" }, H("span", { Text: Label2 })); }));
            Day2 = Today2;
          } else if (Before2 && (Data2.At || 0) - (Before2.Data.At || 0) >= Gap) {
            Out.push(Hold("T|" + Row.Id + Clock(Data2.At), function () { return H("div", { Class: "Day2 Time8" }, H("span", { Text: Clock(Data2.At) })); }));
          }
          if (!Split2 && !State2.Cleared && !Own && !Data2.Pending && Data2.At > Before) {
            const Unread = List.slice(Index).filter(function (Each) { return !Mine(Each); }).length;
            const Count2 = Unread + (Unread === 1 ? " Unread Message" : " Unread Messages");
            Out.push(Hold("N|" + Count2, function () { return H("div", { Class: "Day2 New2" }, H("span", { Text: Count2 })); }));
            Split2 = true;
          }
          const First = !Before2 || Before2.Data.Author !== Data2.Author || Day(Before2.Data.At) !== Today2 || (Data2.At || 0) - (Before2.Data.At || 0) >= Gap;
          const Last = !After || After.Data.Author !== Data2.Author || Day(After.Data.At) !== Today2 || (After.Data.At || 0) - (Data2.At || 0) >= Gap;
          const Note2 = Under(Row, Row === Newest);
          const Key2 = Data2.Real || Row.Id;
          const Sig = JSON.stringify([Data2, First, Last, Note2 ? Note2.className + Note2.textContent : "", State2.Open === Row.Id, State2.Menu === Row.Id, May("React"), Group]);
          const Had = Built.get(Key2);
          if (Had && Had.Sig === Sig) {
            Next.set(Key2, Had);
            Out.push(Had.Node);
            return;
          }
          const Bub = H("div", { Class: "Bub" + (First ? " First" : "") + (Last ? " Last" : "") });
          const Item = H("div", { Class: "Msg" + (Own ? " Own" : "") + (First ? " Head2" : "") + (Data2.Pending ? " Wait" : "") + (Had ? " Kept" : "") });
          Item.Key = Row.Id;
          Next.set(Key2, { Sig: Sig, Node: Item });
          const Slot = Group && !Own ? (Last ? H("span", { Class: "Slot" }, Parts.Face(Ctx, Data2.Author)) : H("span", { Class: "Slot" })) : null;
          if (First && Group && !Own) Item.appendChild(H("div", { Class: "Sender Ink" + Parts.Hue(Data2.Author) }, Parts.Who(Ctx, Data2.Author, true)));
          if (Data2.Deleted) {
            Bub.className += " Gone2";
            Bub.appendChild(H("div", { Class: "Body3" }, H("span", { Class: "Ban", Html: Icons.Ban }), H("span", { Text: Own ? "You Deleted This Message" : "This Message Was Deleted" })));
            Item.appendChild(H("div", { Class: "Lane" }, Slot, Bub));
            Out.push(Item);
            return;
          }
          if (Data2.Reply) {
            const Target = Find(Data2.Reply);
            Bub.appendChild(H("button", { Class: "Quote2", Type: "button", Click: function () { Jump(Data2.Reply); } },
              H("span", { Class: "Who3 Ink" + Parts.Hue(Target ? Target.Data.Author : "") }, Target ? (Mine(Target) ? H("span", { Text: "You" }) : Parts.Who(Ctx, Target.Data.Author, true)) : H("span", { Text: "Message" })),
              H("span", { Class: "Gist Cite2", Text: Target ? Brief(Target) : "Earlier Message" })));
          }
          if (Data2.Files && Data2.Files.length) Bub.appendChild(Parts.Files(Ctx, Data2.Files, Parts.Look));
          if (Data2.Uploading) Bub.appendChild(H("div", { Class: "Small Up3", Text: Data2.Uploading }));
          const Lone2 = Alone(Data2.Text) && !Data2.Reply && !(Data2.Files && Data2.Files.length) && !Data2.Uploading;
          if (Lone2) Bub.className += " Big3";
          Bub.appendChild(H("div", { Class: "Body3" }, Linked(Data2.Text)));
          const Seen2 = Data2.Reactions || {};
          const Keys = Object.keys(Seen2).filter(function (Key) { return Seen2[Key].length; }).sort(function (A, B) { return Seen2[B].length - Seen2[A].length; });
          const Chips = Keys.length ? H("div", { Class: "Chips2" }, Keys.map(function (Key) {
            const Mine2 = Seen2[Key].indexOf(Ctx.Me) !== -1;
            return H("button", { Class: "Chip2" + (Mine2 ? " On" : ""), Type: "button", Text: Key + " " + Seen2[Key].length, Disabled: !May("React"), Click: function () { if (May("React")) Parts.Try(Ctx, function () { return Ctx.Cloud.React(Path, Key); }); } });
          })) : null;
          const Pop = H("div", { Class: State2.Open === Row.Id ? "Fold Pop" : "Fold Pop Shut" }, H("div", { Class: "Inner Emojis" }, Emojis.map(function (Emoji) {
            const On = Seen2[Emoji] && Seen2[Emoji].indexOf(Ctx.Me) !== -1;
            return H("button", { Class: "Emoji" + (On ? " On" : ""), Type: "button", Text: Emoji, Click: function () { Shut(); Parts.Try(Ctx, function () { return Ctx.Cloud.React(Path, Emoji); }); } });
          })));
          const Fold3 = H("div", { Class: State2.Menu === Row.Id ? "Fold Menu3" : "Fold Menu3 Shut" }, H("div", { Class: "Inner" }, Data2.Pending ? [] : Menu(Row, Path)));
          const Tools3 = Data2.Pending ? null : H("div", { Class: "Acts" },
            Quiet || !May("React") ? null : H("button", { Class: "Tiny", Type: "button", AriaLabel: "React", Html: Icons.Smile, Click: function () {
              const Was = State2.Open === Row.Id;
              Shut();
              if (!Was) { State2.Open = Row.Id; Pop.className = "Fold Pop"; }
            } }),
            H("button", { Class: "Tiny", Type: "button", AriaLabel: "More", Html: Icons.Down, Click: function () {
              const Was = State2.Menu === Row.Id;
              Shut();
              if (!Was) { State2.Menu = Row.Id; Fold3.className = "Fold Menu3"; }
            } }));
          Item.appendChild(H("div", { Class: "Lane" }, Slot, H("div", { Class: "Stack3" }, Bub, Chips), Tools3));
          if (Note2) Item.appendChild(Note2);
          if (!Data2.Pending) {
            Item.appendChild(Pop);
            Item.appendChild(Fold3);
          }
          Out.push(Item);
        });
        if (Data.Kind === "Team") Out.unshift(Hold("W|Label", function () { return H("div", { Class: "Day2" }, H("span", { Text: "Welcome" })); }), Welcome.map(function (Text, Index) {
          const Last = Index === Welcome.length - 1;
          return Hold("W|" + Index, function () { return H("div", { Class: "Msg Hello8" + (Index ? "" : " Head2") },
            Index ? null : H("div", { Class: "Sender Ink" + Parts.Hue("Team") }, H("span", { Text: "Team Sup" })),
            H("div", { Class: "Lane" }, H("span", { Class: "Slot" }, Last ? Parts.Room(Ctx, Id, Data) : null), H("div", { Class: "Stack3" }, H("div", { Class: "Bub" + (Index ? "" : " First") + (Last ? " Last" : "") }, H("div", { Class: "Body3", Text: Text }))))); });
        }));
        if (!List.length && Data.Kind !== "Team") Out.push(Hold("Hollow", function () { return H("div", { Class: "Hollow", Text: "No Messages Yet" }); }));
        Built = Next;
        Dom.Patch(Stream, Out);
        const Flag = All2(Stream).find(function (Item) { return Item.className === "Day2 New2"; });
        if (Flag && !State2.Placed && typeof Flag.offsetTop === "number") {
          State2.Placed = true;
          const Place2 = function () { Scroll.scrollTop = Math.max(0, Flag.offsetTop - (Scroll.offsetTop || 0) - 24); };
          Place2();
          setTimeout(Place2, 0);
        } else if (Stick) {
          Bottom();
          setTimeout(Bottom, 0);
        }
      };

      const Watch = function () {
        if (State.Stop) State.Stop();
        const Stops = [];
        Stops.push(Ctx.Cloud.Listen(Place, State2.Count, function (Found) {
          const Was = State2.Rows[0] ? State2.Rows[0].Id : null;
          const Away = !Near() && Scroll.scrollTop;
          State2.Rows = Found;
          State2.Pending = State2.Pending.filter(function (Row) { return !Found.some(function (Each) { return Each.Id === Row.Data.Real; }); });
          State.Last[Id] = Found[0] || null;
          if (Was && Found[0] && Found[0].Id !== Was && !Mine(Found[0]) && Ctx.Arx) Ctx.Arx.Wake();
          if (Away && Found[0] && Found[0].Id !== Was && !Mine(Found[0])) {
            State2.Fresh += 1;
            Tally.textContent = String(State2.Fresh);
          }
          Mark();
          Show();
          Draw();
        }, function (Problem) { Parts.Say(Ctx, Problem); }));
        if (Ctx.Calls && Ctx.Cloud.Calls && !Everyone) Stops.push(Ctx.Cloud.Calls(Id, function (Rows) { Ongoing(Rows); }, function () {}));
        if (Ctx.Cloud.Reads) Stops.push(Ctx.Cloud.Reads(Id, function (Found) {
          Found.forEach(function (Row) { State2.Reads[Row.Id] = Row.Data.At || 0; });
          Show();
        }, function () {}));
        else if (Lane2) {
          let Off = null;
          let Stopped = false;
          Lane2.then(function (Room) {
            if (!Room || Stopped) return;
            Off = Room.On("Seen", function (Who, At) {
              State2.Reads[Who] = At || 0;
              Show();
            });
          });
          Stops.push(function () {
            Stopped = true;
            if (Off) Off();
          });
        }
        State.Stop = function () { Stops.forEach(function (Stop) { if (Stop) Stop(); }); };
      };

      const More = function () {
        const From = Scroll.scrollHeight - Scroll.scrollTop;
        State2.Count += 50;
        Watch();
        setTimeout(function () { Scroll.scrollTop = Scroll.scrollHeight - From; }, 0);
      };

      const Deliver = function () {
        const Text = Box.value;
        const Files = File.Count();
        if (!Text.trim() && !Files) return Promise.resolve();
        Clear();
        if (State2.Edit) {
          const Path = Place.Messages + "/" + State2.Edit;
          return Parts.Try(Ctx, function () { return Ctx.Cloud.Edit(Path, Text, Place.Limit); }, function () { Quit(); Box.value = ""; Grow(); });
        }
        const Ghost = { Id: "Wait" + Date.now(), Data: { Author: Ctx.Me, Text: Text, Files: [], Reply: State2.Reply, At: Date.now(), Pending: true, Reactions: {}, Uploading: Files ? "Sending " + Files + (Files === 1 ? " File" : " Files") : null } };
        State2.Pending.push(Ghost);
        Box.value = "";
        Quit();
        Show();
        Bottom();
        const Reply = Ghost.Data.Reply;
        return Parts.Try(Ctx, async function () {
          const Ids = await File.Take(function (Index, Total) {
            if (Total > 1) {
              Ghost.Data.Uploading = "Sending " + (Index + 1) + " Of " + Total;
              Show();
            }
          });
          Ghost.Data.Uploading = null;
          return Ctx.Cloud.Send(Place, Text, { Files: Ids, Reply: Reply });
        }, function (Real) {
          Ghost.Data.Real = Real;
          if (Files) File.Clear();
          Send.className = "Send Sent";
          setTimeout(function () { Send.className = "Send"; }, 1500);
          Seen.Mark(Id);
          if (Ctx.Arx) Ctx.Arx.Wake();
          if (State2.Rows.some(function (Row) { return Row.Id === Real; })) State2.Pending = State2.Pending.filter(function (Row) { return Row !== Ghost; });
          Show();
          Raise(Id);
        }).then(function (Result) {
          if (Result === undefined) {
            State2.Pending = State2.Pending.filter(function (Row) { return Row !== Ghost; });
            if (!Box.value) Box.value = Text;
            Show();
          }
        });
      };
      Send.addEventListener("click", Deliver);
      Box.addEventListener("paste", function (Event) {
        const Given = Event.clipboardData && Event.clipboardData.files;
        if (!Given || !Given.length || !May("Files")) return;
        if (Event.preventDefault) Event.preventDefault();
        File.Add(Given);
      });
      Field2.addEventListener("dragover", function (Event) { if (Event.preventDefault) Event.preventDefault(); });
      Field2.addEventListener("drop", function (Event) {
        const Given = Event.dataTransfer && Event.dataTransfer.files;
        if (!Given || !Given.length || !May("Files")) return;
        if (Event.preventDefault) Event.preventDefault();
        File.Add(Given);
      });
      Box.addEventListener("keydown", function (Event) {
        if (Event.key === "Enter" && !Event.shiftKey && !Parts.Touch()) {
          if (Event.preventDefault) Event.preventDefault();
          Deliver();
        } else if (Event.key === "Escape") {
          Quit();
        } else if (Event.key === "ArrowUp" && !Box.value) {
          const Last2 = State2.Rows.find(function (Row) { return Mine(Row) && !Row.Data.Deleted && Date.now() - Row.Data.At < Windows.Edit; });
          if (Last2) {
            if (Event.preventDefault) Event.preventDefault();
            Begin(Last2);
          }
        }
      });

      const Status = H("div", { Class: "Small", Text: Group ? Count(Data) : "" });
      const Avatar = Look(Ctx, Id, Data);
      if (!Group && Others[0] && Ctx.Cloud.Presence) {
        Ctx.People[Others[0]] = Ctx.People[Others[0]] || Ctx.Cloud.Person(Others[0]).catch(function () { return null; });
        Promise.all([Ctx.Cloud.Presence(Others[0]).catch(function () { return null; }), Ctx.People[Others[0]]]).then(function (Found) {
          const At = Found[0];
          if (At && Date.now() - At < 5 * 60000) {
            Status.textContent = "Online";
            Status.className = "Small Here";
            if (Avatar.className.indexOf("Face") !== -1) Avatar.className += " Live2";
          } else if (At) Status.textContent = "Last Seen " + (Day(At) === "Today" ? "Today" : Day(At)) + " At " + Clock(At);
          else if (Found[1]) Status.textContent = "@" + Found[1].Handle;
        });
      }
      const Toggle = H("button", { Class: Drawn === Id ? "Who2 On" : "Who2", Type: "button", AriaLabel: "Details", Click: function () { Slide(Drawn !== Id); } },
        H("span", { Class: "Words Cut" }, Name(Ctx, Data)), H("span", { Class: "Chev", Html: Icons.Chevron }));
      Toggles.splice(0, Toggles.length, Toggle);
      const Head = H("div", { Class: "Row Cap3" },
        Parts.Back(Leave2),
        Avatar,
        H("div", { Class: "Whose Grow" }, Toggle, Status),
        Everyone || !May("Calls") || !Ctx.Calls || !Ctx.Cloud.Ring ? null : H("button", { Class: "Icon6", Type: "button", AriaLabel: "Call", Html: Icons.Calls, Click: function () { Ctx.Calls.Start(Id, Data); } }));
      const Banner = H("div", { Class: "Fold Shut Banner4" }, H("div", { Class: "Inner" }));
      const Ongoing = function (Rows) {
        const Live2 = Rows.find(function (Row) { return !(Ctx.Calls && Ctx.Calls.In(Row.Id)) && !(Row.Data.Caller === Ctx.Me && Row.Data.State === "Ring"); });
        if (!Live2 || !Ctx.Calls) {
          Banner.className = "Fold Shut Banner4";
          return;
        }
        Dom.Fill(Banner.firstChild, H("div", { Class: "Row Line4" },
          H("span", { Class: "Glyph3", Html: Icons.Calls }),
          H("span", { Class: "Grow", Text: Live2.Data.State === "Ring" ? "Call Ringing" : "Call In Progress" }),
          H("button", { Class: "Pill Join4", Type: "button", Text: "Join", Click: function () { Ctx.Calls.Join(Id, Data, Live2.Id); Banner.className = "Fold Shut Banner4"; } })));
        Banner.className = "Fold Banner4";
      };

      Watch();
      if (Quiet) return H("div", { Class: "Flow Rise" }, Head, Field2, H("div", { Class: "Only8", Text: "Only Team Sup Can Send Here" }));
      if (Muted) return H("div", { Class: "Flow Rise" }, Head, Banner, Field2, H("div", { Class: "Only8", Text: Model.Allowed(Data, "Send") === "Owner" ? "Only The Owner Can Send Here" : "Only Admins Can Send Here" }));
      return H("div", { Class: "Flow Rise" }, Head, Banner, Field2, Note, Tray, File.Strip, Bar);
    };

    const Leave2 = function () {
      Halt();
      Slide(false);
      State.Id = null;
      Ctx.Route = ["Chats"];
      Root.className = "Chats3 Mail";
      Dom.Fill(Holder, Empty("Pick a Chat"));
      Draw();
    };

    const Open = function (Id, Still) {
      if (!Still && State.Id === Id) {
        Root.className = "Chats3 Mail Picked";
        Ctx.Route = ["Chat", Id];
        if (State.Reply && State.Reply.Chat === Id && Holder.firstChild && Holder.firstChild.className === "Flow Rise") {
          const Back3 = State.Reply.Author;
          State.Reply = null;
          Snap(Id, Back3);
        }
        return;
      }
      Halt();
      if (Drawn !== Id) Slide(false);
      State.Id = Id;
      Root.className = Still ? "Chats3 Mail" : "Chats3 Mail Picked";
      Ctx.Route = Still ? ["Chats"] : ["Chat", Id];
      Draw();
      Ctx.Cloud.Conversation(Id).then(function (Found) {
        if (State.Id !== Id) return;
        if (!Found) {
          Dom.Fill(Holder, Empty("Chat Not Found"));
          return;
        }
        Info(Id, Found.Data);
        Dom.Fill(Holder, Thread(Id, Found.Data));
        if (State.Reply && State.Reply.Chat === Id) {
          const Back2 = State.Reply.Author;
          State.Reply = null;
          Snap(Id, Back2);
        }
        Slide(Drawn === Id);
        Seen.Mark(Id);
      }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
    };

    Go.addEventListener("click", function () {
      Parts.Try(Ctx, async function () {
        if (!State.Group) {
          const Uid = await Ctx.Cloud.Find(Handle.Input.value.replace(/^@/, ""));
          if (!Uid) throw new Error("No such handle");
          return Ctx.Cloud.Direct(Uid);
        }
        return Ctx.Cloud.Group(Title.Input.value, await Handles(Ctx, Crowd.Input.value));
      }, function (Id) {
        Handle.Input.value = "";
        Title.Input.value = "";
        Crowd.Input.value = "";
        Form.className = "Fold Shut";
        Plus.className = "Icon6";
        return Reload().then(function () { Open(Id); });
      });
    });

    Root.appendChild(Inbox);
    Root.appendChild(Split);
    Inbox.appendChild(Viewer);
    Reload().then(function () {
      if (Start) Open(Start);
      else if (State.Rows.length && !State.Id && !(typeof matchMedia === "function" && matchMedia("(max-width: 980px)").matches)) Open(State.Rows[0].Id, true);
    });
    return Root;
  };

  return { Make: Make, Handles: Handles };
})();

if (typeof module !== "undefined") module.exports = Messages;
