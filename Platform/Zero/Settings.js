const Settings = (function () {
  const H = Dom.Make;
  const Side = 256;

  const Square = function (File) {
    return new Promise(function (Done, Fail) {
      const Url = URL.createObjectURL(File);
      const Image2 = new Image();
      Image2.onload = function () {
        const Edge = Math.min(Image2.naturalWidth, Image2.naturalHeight);
        const Canvas = document.createElement("canvas");
        Canvas.width = Side;
        Canvas.height = Side;
        Canvas.getContext("2d").drawImage(Image2, (Image2.naturalWidth - Edge) / 2, (Image2.naturalHeight - Edge) / 2, Edge, Edge, 0, 0, Side, Side);
        URL.revokeObjectURL(Url);
        Canvas.toBlob(function (Blob2) {
          if (!Blob2) {
            Fail(new Error("Could not read that picture"));
            return;
          }
          Blob2.arrayBuffer().then(function (Buffer) { Done(new Uint8Array(Buffer)); }, Fail);
        }, "image/jpeg", 0.85);
      };
      Image2.onerror = function () {
        URL.revokeObjectURL(Url);
        Fail(new Error("That file is not a picture"));
      };
      Image2.src = Url;
    });
  };

  const Sections = [
    { Name: "Account", Icon: "Me", Hint: "Name and bio", Badge: "Purple" },
    { Name: "Picture", Icon: "Camera", Hint: "Photo or emoji", Badge: "Green" },
    { Name: "Privacy", Icon: "Ban", Hint: "Blocked people", Badge: "Blue" },
    { Name: "About", Icon: "Info", Hint: "Version", Badge: "Blue" }
  ];

  const Make = function (Ctx) {
    const State = { Tab: "Account" };
    const Tools = Ctx.Gear || {};
    const Card = H("div", { Class: "Card3" });
    const Nav = H("div", { Class: "Convos" });
    const Holder = H("section", { Class: "Pane Thread" });

    const Portrait = function (Big) {
      const Span = H("span", { Class: "Face Hue" + Parts.Hue(Ctx.Me) + (Big ? " " + Big : ""), Text: Parts.Glyph(Ctx.Me) });
      Parts.Paint(Ctx, Span, Ctx.Me, Ctx.Profile.Avatar);
      return Span;
    };

    const Changed = function (Avatar) {
      Ctx.Profile.Avatar = Avatar;
      delete Ctx.People[Ctx.Me];
      if (Ctx.Mine) Ctx.Mine();
      Hero();
      Open(State.Tab);
    };

    const Hero = function () {
      const Pick = H("button", { Class: "Pick3", Type: "button", AriaLabel: "Change Picture", Click: function () { Open("Picture", true); } }, Portrait("Huge3"));
      Dom.Fill(Card, Pick,
        H("div", { Class: "Words", Text: Ctx.Profile.Name }),
        H("div", { Class: "Small", Text: "@" + Ctx.Profile.Handle + (Ctx.Admin ? " · Admin" : "") }),
        Ctx.Profile.Bio ? H("div", { Class: "Bio2", Text: Ctx.Profile.Bio }) : null);
    };

    const Top = function (Title, Small) {
      return H("div", { Class: "Row Top4" }, Parts.Back(function () { Shell.className = "Settings Mail"; }), H("div", { Class: "Top3 Grow" }, H("div", { Class: "Words", Text: Title }), H("div", { Class: "Small", Text: Small })));
    };

    const Block = function (Title) {
      const Root = H("div", { Class: "Group2" }, H("div", { Class: "Cap", Text: Title }));
      for (let Index = 1; Index < arguments.length; Index++) if (arguments[Index]) Root.appendChild(arguments[Index]);
      return Root;
    };

    const Pill = function (Text, Class, Work) {
      return H("button", { Class: "Pill " + Class, Type: "button", Text: Text, Click: Work });
    };

    const Account = function () {
      const Name = Parts.Field("Name", { Value: Ctx.Profile.Name });
      const Bio = Parts.Field("Bio", { Tag: "textarea", Value: Ctx.Profile.Bio });
      const Save = Pill("Save", "Hot", function () {
        Parts.Try(Ctx, async function () {
          await Ctx.Cloud.Reprofile(Name.Input.value, Bio.Input.value, Ctx.Profile.Avatar);
        }, function () { return Ctx.Restart(); });
      });
      return [Top("Account", "How people find and see you"), H("div", { Class: "Panel2" }, H("div", { Class: "Small", Text: "Username @" + Ctx.Profile.Handle }), Name.Element, Bio.Element, H("div", { Class: "Row Ends" }, Save))];
    };

    const Picture = function () {
      const Photo = Parts.Photo(Ctx.Profile.Avatar);
      const Input = H("input", { Type: "file", Accept: "image/*", Class: "Hidden2" });
      Input.addEventListener("change", function () {
        const File = Input.files && Input.files[0];
        if (!File) return;
        Parts.Try(Ctx, async function () {
          const Bytes = Tools.Square ? await Tools.Square(File) : await Square(File);
          const Hash = typeof createImageBitmap === "function" ? await Guard.Fingerprint(new Blob([Bytes])).catch(function () { return null; }) : null;
          return Ctx.Cloud.Picture(Bytes, "image/jpeg", Hash);
        }, function (Id) {
          Ctx.Say("Photo Updated");
          Changed(Id);
        });
      });
      const Upload = Pill(Photo ? "Replace Photo" : "Upload Photo", "Hot", function () { Input.click(); });
      const Remove = Photo ? Pill("Remove Photo", "Soft", function () {
        Parts.Try(Ctx, function () { return Ctx.Cloud.Unpicture(null); }, function () { Changed(null); });
      }) : null;
      const Current = Photo ? null : Parts.Glyph(Ctx.Me, Ctx.Profile.Avatar);
      const Chooser = Parts.Chooser(Current, function (Glyph) {
        Parts.Try(Ctx, function () { return Ctx.Cloud.Unpicture(Glyph); }, function () { Changed(Glyph); });
      });
      Chooser.Element.className = "Fold";
      return [Top("Picture", "A photo, or an emoji if you would rather not"),
        H("div", { Class: "Row Stage3" }, Portrait("Huge4"), H("div", { Class: "Row Moves" }, Upload, Remove), Input),
        Block("Emoji", Chooser.Element)];
    };

    const Privacy = function () {
      const Who = Parts.Field("Block a handle", { Bare: true, Placeholder: "@handle" });
      const Blocks = H("div", { Class: "Blocks" });
      const Load = function () {
        return Ctx.Cloud.Blocked().then(function (Rows) {
          Dom.Fill(Blocks, Rows.map(function (Row2) {
            return H("div", { Class: "Line" }, Parts.Face(Ctx, Row2.Id), H("span", { Class: "Grow" }, Parts.Who(Ctx, Row2.Id)), Pill("Unblock", "Soft", function () { Parts.Try(Ctx, function () { return Ctx.Cloud.Unblock(Row2.Id); }, Load); }));
          }));
          if (!Rows.length) Blocks.appendChild(H("div", { Class: "Small", Text: "Nobody blocked" }));
        }).catch(function (Problem) { Parts.Say(Ctx, Problem); });
      };
      Load();
      const Go = Pill("Block", "Soft", function () {
        Parts.Try(Ctx, async function () {
          const Uid = await Ctx.Cloud.Find(Who.Input.value.trim().replace(/^@/, "").toLowerCase());
          if (!Uid) throw new Error("No such handle");
          await Ctx.Cloud.Block(Uid);
        }, function () {
          Who.Input.value = "";
          return Load();
        });
      });
      return [Top("Privacy", "Blocked people cannot message you"), Block("Blocked", Blocks), Block("Block Someone", H("div", { Class: "Row" }, H("div", { Class: "Grow" }, Who.Element), Go))];
    };

    const About = function () {
      return [Top("About", "What you are running"),
        H("div", { Class: "Line" }, H("span", { Class: "Badge Purple", Html: Icons.Info }), H("span", { Class: "Grow", Text: "Sup " + Ctx.Version }))];
    };

    const Builders = { Account: Account, Picture: Picture, Privacy: Privacy, About: About };

    const Open = function (Name, Show) {
      State.Tab = Name;
      if (Show) Shell.className = "Settings Mail Picked";
      Dom.Fill(Nav, Sections.map(function (Each) {
        return H("button", { Class: "Convo" + (Each.Name === Name ? " On" : ""), Type: "button", AriaLabel: Each.Name, Click: function () { Open(Each.Name, true); } },
          H("span", { Class: "Badge " + Each.Badge, Html: Icons[Each.Icon] }),
          H("span", { Class: "Whose" }, H("span", { Class: "Big", Text: Each.Name }), H("span", { Class: "Prev", Text: Each.Hint })));
      }));
      Dom.Fill(Holder, H("div", { Class: "Body2 Rise" }, Builders[Name]()));
    };

    const Out = H("button", { Class: "Pill Soft Out2", Type: "button", Text: "Sign out", Click: function () { Parts.Try(Ctx, function () { return Ctx.Link.SignOut(); }); } });

    const Shell = H("div", { Class: "Settings Mail" }, H("section", { Class: "Pane Roster" }, Card, Nav, Out), Holder);
    Hero();
    Open("Account");
    return Shell;
  };

  return { Make: Make, Square: Square };
})();

if (typeof module !== "undefined") module.exports = Settings;
