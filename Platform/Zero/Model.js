const Model = (function () {
  const Now = { Sentinel: "Now" };
  const Watch = typeof Guard !== "undefined" ? Guard : require("./Guard.js");

  const Union = function (Values) {
    return { Sentinel: "Union", Values: Values };
  };

  const Remove = function (Values) {
    return { Sentinel: "Remove", Values: Values };
  };

  const Increment = function (Amount) {
    return { Sentinel: "Increment", Amount: Amount };
  };

  const Rates = {
    Send: [200, 40, 3000],
    Hall: [1500, 10, 400],
    Touch: [200, 60, 3000],
    Chat: [1000, 10, 100],
    Manage: [500, 20, 300],
    Sup: [300, 30, 300],
    Beat: [20000, 3, 1500],
    Profile: [1000, 10, 100],
    Social: [300, 30, 500],
    File: [1000, 10, 100],
    Chunk: [0, 40, 160],
    Post: [300, 40, 600],
    Call: [3000, 6, 100],
    Moment: [1000, 10, 60]
  };

  const Limits = {
    Handle: /^[a-z0-9_]{3,20}$/,
    Channel: /^[a-z0-9-]{1,40}$/,
    Invite: /^[A-Za-z0-9]{8,32}$/,
    Name: 40,
    Bio: 300,
    Group: 60,
    Members: 25,
    Text: 4000,
    Board: 20000,
    Comment: 2000,
    Reply: 10000,
    Thread: 20000,
    Article: 100000,
    Title: 150,
    Subtitle: 300,
    About: 500,
    Topic: 200,
    Nick: 32,
    Reason: 500,
    Files: 10,
    Reactions: 20,
    Key: 16,
    Tags: 5,
    Tag: 24,
    Categories: 20,
    Mods: 50,
    Chunk: 524288,
    File: 4194304,
    Chunks: 8,
    Invited: 30,
    Sup: 300000,
    Caption: 120,
    Moments: 12
  };

  const Ranks = ["Member", "Mod", "Admin", "Owner"];

  const Fault = function (What) {
    const Problem = new Error(What);
    Problem.Code = "Invalid";
    return Problem;
  };

  const Text = function (Value, Least, Most, What) {
    if (typeof Value !== "string" || Value.length < Least || Value.length > Most) throw Fault(What + " must be " + Least + " to " + Most + " characters");
    return Vet(Value);
  };

  const Level = function (Rank) {
    return Ranks.indexOf(Rank) + 1;
  };

  const DirectId = function (One, Two) {
    return "Direct_" + (One < Two ? One + "_" + Two : Two + "_" + One);
  };

  const Folder = function (Path) {
    return Path.slice(0, Path.lastIndexOf("/"));
  };

  const Unique = function (List) {
    return List.filter(function (Item, Index) { return List.indexOf(Item) === Index; });
  };

  const Body = function (Value, Files, Limit) {
    Text(Value, 0, Limit, "Text");
    if (!Array.isArray(Files) || Files.length > Limits.Files) throw Fault("At most " + Limits.Files + " files");
    if (!Value.length && !Files.length) throw Fault("A message needs text or a file");
  };

  const Tags = function (List) {
    if (!Array.isArray(List) || List.length > Limits.Tags) throw Fault("At most " + Limits.Tags + " tags");
    List.forEach(function (Tag) { Text(Tag, 1, Limits.Tag, "Tag"); });
    return Unique(List);
  };

  const Vet = function (Value, Where) {
    const Verdict = Watch.Check(Value, Where);
    if (Verdict.Ok) return Value;
    const Problem = new Error(Verdict.Note);
    Problem.Code = "Blocked";
    Problem.Kind = Verdict.Kind;
    throw Problem;
  };

  const Profile = function (Handle, Name, Bio, Avatar) {
    if (!Limits.Handle.test(Handle)) throw Fault("Handle must be 3 to 20 of a-z, 0-9 and _");
    Vet(Handle, "Name");
    Vet(Name, "Name");
    Vet(Bio || "", "Public");
    return { Handle: Handle, Name: Text(Name, 1, Limits.Name, "Name"), Bio: Text(Bio || "", 0, Limits.Bio, "Bio"), Avatar: Avatar ? Text(Avatar, 1, 64, "Picture") : null, Created: Now };
  };

  const Photo = function (Value) {
    return typeof Value === "string" && /^[A-Za-z0-9]{20}$/.test(Value);
  };

  const Direct = function (Me, Other, Live) {
    if (Me === Other) throw Fault("A direct chat needs another person");
    return { Kind: "Direct", Members: [Me, Other], Owner: null, Name: null, Emoji: null, Live: Live || null, Created: Now, Updated: Now, Last: null };
  };

  const Group = function (Me, Name, Others, Live) {
    const Members = Unique([Me].concat(Others || []));
    if (Members.length > Limits.Members) throw Fault("A group holds at most " + Limits.Members + " people");
    Vet(Name, "Name");
    return { Kind: "Group", Members: Members, Owner: Me, Name: Text(Name, 1, Limits.Group, "Group name"), Emoji: null, Live: Live || null, Created: Now, Updated: Now, Last: null };
  };

  const Order = function (Row) {
    if (!Row.Data.Last && Row.Id === "Team") return 0;
    return Number(new Date(Row.Data.Updated)) || 0;
  };

  const Acts = ["Send", "React", "Files", "Sups", "Calls", "Add", "Remove", "Edit", "Delete", "Promote"];
  const Levels = ["Everyone", "Admins", "Owner"];
  const Standard = { Send: "Everyone", React: "Everyone", Files: "Everyone", Sups: "Everyone", Calls: "Everyone", Add: "Admins", Remove: "Admins", Edit: "Admins", Delete: "Admins", Promote: "Owner" };

  const Allowed = function (Data, Act) {
    const Kept = (Data && Data.Perms) || {};
    return Levels.indexOf(Kept[Act]) !== -1 ? Kept[Act] : Standard[Act];
  };

  const Staff = function (Data, Uid) {
    return Boolean(Data) && (Data.Owner === Uid || (Data.Admins || []).indexOf(Uid) !== -1);
  };

  const Can = function (Data, Uid, Act) {
    if (!Data || Data.Kind !== "Group") return true;
    if (Data.Owner === Uid) return true;
    const Need = Allowed(Data, Act);
    return Need === "Everyone" || (Need === "Admins" && (Data.Admins || []).indexOf(Uid) !== -1);
  };

  const Team = function () {
    return { Kind: "Team", Members: [], Owner: null, Name: "Team Sup", Emoji: null, Live: null, Created: Now, Updated: Now, Last: null };
  };

  const Message = function (Me, Value, Files, Reply, Limit) {
    Body(Value, Files || [], Limit || Limits.Text);
    return { Author: Me, Text: Value, Files: Files || [], Reply: Reply || null, At: Now, Edited: null, Deleted: false, Reactions: {}, Touched: null };
  };

  const Sup = function (Me, Image, Caption) {
    if (typeof Image !== "string" || Image.length < 200 || Image.length > Limits.Sup || !/^[A-Za-z0-9+\/]+={0,2}$/.test(Image)) throw Fault("A Sup is a picture of 200 to " + Limits.Sup + " base64 characters");
    Vet(Caption || "", "Private");
    return { Author: Me, Caption: Text(Caption || "", 0, Limits.Caption, "Caption"), At: Now, Opened: [], Size: Image.length };
  };

  const Week = function (Millis) {
    const Day = new Date(Millis);
    Day.setHours(0, 0, 0, 0);
    Day.setDate(Day.getDate() - (Day.getDay() + 6) % 7);
    const Two = function (Value) { return String(Value).padStart(2, "0"); };
    return Day.getFullYear() + "-" + Two(Day.getMonth() + 1) + "-" + Two(Day.getDate());
  };

  const Moment = function (When, Image, Caption) {
    if (typeof When !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(When)) throw Fault("A week is a date like 2026-12-07");
    if (typeof Image !== "string" || Image.length < 200 || Image.length > Limits.Sup || !/^[A-Za-z0-9+\/]+={0,2}$/.test(Image)) throw Fault("A photo is a picture of 200 to " + Limits.Sup + " base64 characters");
    Vet(Caption || "", "Private");
    return { Week: When, Caption: Text(Caption || "", 0, Limits.Caption, "Caption"), At: Now, Size: Image.length };
  };

  const Edit = function (Value, Limit) {
    return { Text: Text(Value, 0, Limit || Limits.Text, "Text"), Edited: Now };
  };

  const Erase = function () {
    return { Text: "", Files: [], Deleted: true, Reactions: {} };
  };

  const Key = function (Emoji) {
    return Text(Emoji, 1, Limits.Key, "Reaction");
  };

  const Server = function (Me, Name, Public, About, Icon) {
    if (typeof Public !== "boolean") throw Fault("Public must be true or false");
    return { Name: Text(Name, 1, Limits.Group, "Server name"), Owner: Me, Icon: Icon || null, Public: Public, About: Text(About || "", 0, Limits.About, "About"), Created: Now };
  };

  const Member = function (Rank, Invite) {
    if (!Level(Rank)) throw Fault("Unknown rank");
    return { Rank: Rank, Joined: Now, Nick: null, Invite: Invite || null };
  };

  const Channel = function (Name, Kind, Topic, Position) {
    if (!Limits.Channel.test(Name)) throw Fault("Channel names are 1 to 40 of a-z, 0-9 and -");
    if (Kind !== "Text" && Kind !== "Board") throw Fault("Channel kind is Text or Board");
    if (!Number.isInteger(Position) || Position < 0 || Position > 1000) throw Fault("Position is 0 to 1000");
    return { Name: Name, Kind: Kind, Topic: Text(Topic || "", 0, Limits.Topic, "Topic"), Position: Position, Created: Now };
  };

  const Invite = function (Me, ServerId, Days) {
    if (!Number.isInteger(Days) || Days < 1 || Days > Limits.Invited) throw Fault("Invites last 1 to " + Limits.Invited + " days");
    return { Server: ServerId, By: Me, Created: Now, Expires: new Date(Date.now() + Days * 86400000) };
  };

  const Ban = function (Me, Reason) {
    return { By: Me, At: Now, Reason: Text(Reason || "", 0, Limits.Reason, "Reason") };
  };

  const Post = function (Me, Title, Value, Files) {
    Vet(Title, "Public");
    Vet(Value, "Public");
    Body(Value, Files || [], Limits.Board);
    return { Author: Me, Title: Text(Title, 1, Limits.Title, "Title"), Text: Value, Files: Files || [], At: Now, Edited: null, Deleted: false, Pinned: false, Reactions: {}, Touched: null };
  };

  const ErasePost = function () {
    return { Title: "", Text: "", Files: [], Deleted: true, Pinned: false, Reactions: {} };
  };

  const Article = function (Me, Title, Subtitle, Value, TagList, Cover, Publish) {
    return {
      Author: Me,
      Title: Text(Title, 1, Limits.Title, "Title"),
      Subtitle: Text(Subtitle || "", 0, Limits.Subtitle, "Subtitle"),
      Body: Text(Value, 0, Limits.Article, "Body"),
      Cover: Cover || null,
      Tags: Tags(TagList || []),
      State: Publish ? "Published" : "Draft",
      Created: Now,
      Published: Publish ? Now : null,
      Edited: null,
      Deleted: false,
      Reactions: {},
      Touched: null
    };
  };

  const EraseArticle = function () {
    return { Title: "", Subtitle: "", Body: "", Cover: null, Tags: [], Deleted: true, Reactions: {} };
  };

  const Forum = function (Name, About, Categories, Mods) {
    if (!Array.isArray(Categories) || !Categories.length || Categories.length > Limits.Categories) throw Fault("A forum has 1 to " + Limits.Categories + " categories");
    Categories.forEach(function (Item) { Text(Item, 1, Limits.Name, "Category"); });
    if (!Array.isArray(Mods) || Mods.length > Limits.Mods) throw Fault("At most " + Limits.Mods + " moderators");
    return { Name: Text(Name, 1, Limits.Group, "Forum name"), About: Text(About || "", 0, Limits.About, "About"), Categories: Unique(Categories), Mods: Unique(Mods), Created: Now };
  };

  const Thread = function (Me, Category, Title, Value, TagList) {
    return {
      Author: Me,
      Title: Text(Title, 1, Limits.Title, "Title"),
      Text: Text(Value, 1, Limits.Thread, "Text"),
      Category: Text(Category, 1, Limits.Name, "Category"),
      Tags: Tags(TagList || []),
      At: Now,
      Updated: Now,
      Edited: null,
      Deleted: false,
      Pinned: false,
      Locked: false,
      Replies: 0,
      Last: null,
      Reactions: {},
      Touched: null
    };
  };

  const EraseThread = function () {
    return { Title: "", Text: "", Tags: [], Deleted: true, Pinned: false, Reactions: {} };
  };

  const Call = function (Me, Members) {
    if (!Array.isArray(Members) || Members.indexOf(Me) === -1) throw Fault("Only members can call");
    if (Members.length < 2) throw Fault("Nobody else is here to call");
    return { Caller: Me, Members: Members.slice(), At: Now, State: "Ring", Ended: null };
  };

  const File = function (Me, Name, Type, Size, Scope) {
    if (!Number.isInteger(Size) || Size < 1 || Size > Limits.File) throw Fault("Files are 1 byte to 4 MB");
    if (!/^(Public|Chat\/[A-Za-z0-9_]+|Server\/[A-Za-z0-9]+)$/.test(Scope)) throw Fault("Unknown file scope");
    return { Owner: Me, Name: Text(Name, 1, 120, "File name"), Type: Text(Type || "application/octet-stream", 1, 100, "File type"), Size: Size, Chunks: Math.ceil(Size / Limits.Chunk), Scope: Scope, Created: Now };
  };

  const Split = function (Bytes) {
    const Parts = [];
    for (let From = 0; From < Bytes.length; From += Limits.Chunk) {
      Parts.push({ Data: Bytes.slice(From, From + Limits.Chunk) });
    }
    return Parts;
  };

  const Join = function (Parts, Size) {
    const Bytes = new Uint8Array(Size);
    let At = 0;
    Parts.forEach(function (Part) {
      if (typeof Part.Data !== "string") {
        const Raw = Part.Data.subarray(0, Size - At);
        Bytes.set(Raw, At);
        At += Raw.length;
        return;
      }
      const Binary = atob(Part.Data);
      for (let Index = 0; Index < Binary.length && At < Size; Index++) Bytes[At++] = Binary.charCodeAt(Index);
    });
    return Bytes;
  };

  return {
    Now: Now,
    Photo: Photo,
    Vet: Vet,
    Watch: Watch,
    Team: Team,
    Acts: Acts,
    Levels: Levels,
    Standard: Standard,
    Allowed: Allowed,
    Staff: Staff,
    Can: Can,
    Order: Order,
    Union: Union,
    Remove: Remove,
    Increment: Increment,
    Limits: Limits,
    Rates: Rates,
    Ranks: Ranks,
    Level: Level,
    Fault: Fault,
    DirectId: DirectId,
    Folder: Folder,
    Profile: Profile,
    Direct: Direct,
    Group: Group,
    Message: Message,
    Sup: Sup,
    Week: Week,
    Moment: Moment,
    Call: Call,
    Edit: Edit,
    Erase: Erase,
    Key: Key,
    Server: Server,
    Member: Member,
    Channel: Channel,
    Invite: Invite,
    Ban: Ban,
    Post: Post,
    ErasePost: ErasePost,
    Article: Article,
    EraseArticle: EraseArticle,
    Forum: Forum,
    Thread: Thread,
    EraseThread: EraseThread,
    File: File,
    Split: Split,
    Join: Join
  };
})();

if (typeof module !== "undefined") module.exports = Model;
