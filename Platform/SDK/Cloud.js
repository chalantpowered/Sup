const Test = require("node:test");
const Assert = require("node:assert/strict");
const Model = require("../Zero/Model.js");
const Rest = require("../Zero/Rest.js");
const Cloud = require("../Zero/Cloud.js");

const Host = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8181";
const Project = "demo-sup";
const Base = "http://" + Host + "/v1";

const Segment = function (Data) {
  return Buffer.from(JSON.stringify(Data)).toString("base64url");
};

const Token = function (Uid) {
  const Now = Math.floor(Date.now() / 1000);
  return Segment({ alg: "none", typ: "JWT" }) + "." + Segment({
    iss: "https://securetoken.google.com/" + Project,
    aud: Project,
    auth_time: Now,
    user_id: Uid,
    sub: Uid,
    iat: Now,
    exp: Now + 3600,
    firebase: { identities: {}, sign_in_provider: "password" }
  }) + ".";
};

const Driver = function (Uid) {
  return Rest.Create({ Base: Base, Project: Project, Uid: Uid, Token: async function () { return Uid ? Token(Uid) : null; } });
};

const Owner = Rest.Create({ Base: Base, Project: Project, Uid: "owner", Token: async function () { return "owner"; } });

const Put = function (Path, Data) {
  return { Kind: "Set", Path: Path, Data: Data };
};

const Change = function (Path, Pairs) {
  return { Kind: "Update", Path: Path, Fields: Pairs };
};

const Drop = function (Path) {
  return { Kind: "Delete", Path: Path };
};

const Refused = function (Work) {
  return Assert.rejects(Work, function (Problem) {
    if (Problem.Code !== "Denied") throw Problem;
    return true;
  });
};

const Reset = async function () {
  const Response = await fetch("http://" + Host + "/emulator/v1/projects/" + Project + "/databases/(default)/documents", { method: "DELETE" });
  if (!Response.ok) throw new Error("emulator reset failed " + Response.status);
};

const Cast = async function () {
  const People = {};
  for (const Name of ["Alice", "Bob", "Carol", "Dave", "Eve"]) {
    const Uid = Name.toLowerCase();
    People[Name] = Cloud.Create(Driver(Uid));
    People[Name].Raw = Driver(Uid);
    await People[Name].Register(Uid, Name);
  }
  return People;
};

const Crown = function (Uid) {
  return Owner.Commit([Put("Admins/" + Uid, { At: Model.Now })]);
};

Test.beforeEach(Reset);

Test("profiles and handles", async function () {
  const P = await Cast();
  Assert.equal((await P.Bob.Person("alice")).Name, "Alice");
  Assert.equal(await P.Bob.Find("alice"), "alice");
  const Stranger = Cloud.Create(Driver("zed"));
  await Refused(Stranger.Register("alice", "Fake"));
  await Refused(P.Bob.Raw.Commit([Put("Users/zed", Model.Profile("zed", "Zed")), Put("Handles/zed", { Uid: "zed" })]));
  await Refused(Driver("zed").Commit([Put("Users/zed", Object.assign(Model.Profile("zzz", "Zed"), { Handle: "Bad Handle" })), Put("Handles/Bad Handle", { Uid: "zed" })]));
  await Refused(P.Bob.Raw.Commit([Change("Users/alice", [[["Name"], "Hacked"]])]));
  await P.Alice.Rehandle("alice2");
  Assert.equal(await P.Bob.Find("alice2"), "alice");
  Assert.equal(await P.Bob.Find("alice"), null);
  await Stranger.Register("alice", "New Alice");
  Assert.equal(await P.Bob.Find("alice"), "zed");
  await Refused(P.Bob.Raw.Commit([Put("Handles/bobby", { Uid: "bob" })]));
  await P.Alice.Reprofile("Alice A.", "hello", null);
  Assert.equal((await P.Bob.Person("alice")).Bio, "hello");
  await Refused(P.Alice.Raw.Commit([Put("Admins/alice", { At: Model.Now })]));
  Assert.equal(await P.Alice.Admin(), false);
});

Test("direct messages, blocking and inbox", async function () {
  const P = await Cast();
  const Chat = await P.Alice.Direct("bob");
  Assert.equal(Chat, Model.DirectId("alice", "bob"));
  Assert.equal(await P.Bob.Direct("alice"), Chat);
  const Place = P.Alice.Places.Chat(Chat);
  await P.Alice.Send(Place, "hi bob");
  await P.Bob.Send(Place, "hi alice");
  const Seen = await P.Bob.Messages(Place);
  Assert.deepEqual(Seen.map(function (Row) { return Row.Data.Text; }).sort(), ["hi alice", "hi bob"]);
  const Inbox = await P.Bob.Inbox();
  Assert.deepEqual(Inbox.map(function (Row) { return Row.Id; }), [Chat, "Team"]);
  await Refused(P.Carol.Messages(Place));
  await Refused(P.Carol.Send(Place, "let me in"));
  await Refused(P.Carol.Raw.Commit([Put("Chats/Direct_alice_bob_x", Model.Direct("carol", "dave"))]));
  await Refused(P.Carol.Raw.Commit([Put("Chats/Direct_alice_carol", Model.Direct("carol", "dave"))]));
  await Refused(P.Carol.Raw.Commit([Put("Chats/" + Model.DirectId("carol", "ghost"), Model.Direct("carol", "ghost"))]));
  await P.Dave.Block("carol");
  await Refused(P.Carol.Direct("dave"));
  const Late = await P.Carol.Direct("eve");
  await P.Eve.Block("carol");
  await Refused(P.Carol.Send(P.Carol.Places.Chat(Late), "you there?"));
  await P.Eve.Unblock("carol");
  await P.Carol.Send(P.Carol.Places.Chat(Late), "you there?");
  const Bob = (await P.Bob.Messages(Place)).find(function (Row) { return Row.Data.Author === "bob"; });
  await Refused(P.Alice.Raw.Commit([Change("Chats/" + Chat, [[["Updated"], Model.Now], [["Last"], Bob.Id]])]));
  await Refused(P.Alice.Raw.Commit([Put("Chats/" + Chat + "/Messages/forged", Object.assign(Model.Message("alice", "x"), { Author: "bob" }))]));
  await Assert.rejects(P.Alice.Send(Place, "y".repeat(4001)), function (Problem) { return Problem.Code === "Invalid"; });
  await Refused(P.Alice.Raw.Commit([Put("Chats/" + Chat + "/Messages/long", Object.assign(Model.Message("alice", "y"), { Text: "y".repeat(4001) }))]));
});

Test("messages: edit, soft delete, reactions", async function () {
  const P = await Cast();
  const Chat = await P.Alice.Direct("bob");
  const Place = P.Alice.Places.Chat(Chat);
  const Id = await P.Alice.Send(Place, "first");
  const Path = Place.Messages + "/" + Id;
  await P.Alice.Edit(Path, "first, edited");
  let Row = (await P.Bob.Messages(Place))[0];
  Assert.equal(Row.Data.Text, "first, edited");
  Assert.ok(Row.Data.Edited > 0);
  await Refused(P.Bob.Edit(Path, "bob was here"));
  Assert.equal(await P.Bob.React(Path, "👍"), true);
  Assert.equal(await P.Alice.React(Path, "👍"), true);
  Assert.equal(await P.Alice.React(Path, "🔥"), true);
  Row = (await P.Bob.Messages(Place))[0];
  Assert.deepEqual(Row.Data.Reactions["👍"], ["bob", "alice"]);
  Assert.equal(await P.Bob.React(Path, "👍"), false);
  Row = (await P.Bob.Messages(Place))[0];
  Assert.deepEqual(Row.Data.Reactions["👍"], ["alice"]);
  await Refused(P.Bob.Raw.Commit([Change(Path, [[["Reactions", "😈"], Model.Union(["alice"])], [["Touched"], "😈"]])]));
  await Refused(P.Bob.Raw.Commit([Change(Path, [[["Reactions", "a"], Model.Union(["bob"])], [["Reactions", "b"], Model.Union(["bob"])], [["Touched"], "a"]])]));
  await Refused(P.Bob.Raw.Commit([Change(Path, [[["Reactions", "👍"], Model.Remove(["alice"])], [["Touched"], "👍"]])]));
  await Refused(P.Bob.Raw.Commit([Change(Path, [[["Reactions", "x".repeat(17)], Model.Union(["bob"])], [["Touched"], "x".repeat(17)]])]));
  await Refused(P.Bob.Raw.Commit([Change(Path, [[["Reactions", "👋"], Model.Union(["bob"])], [["Touched"], "👋"], [["Text"], "sneaky"]])]));
  await Refused(P.Bob.Raw.Commit([Change(Path, [[["Reactions", "🙃"], Model.Union(["bob"])], [["Touched"], "👍"]])]));
  await Refused(P.Bob.Erase(Path));
  await P.Alice.Erase(Path);
  Row = (await P.Bob.Messages(Place))[0];
  Assert.equal(Row.Data.Deleted, true);
  Assert.equal(Row.Data.Text, "");
  Assert.deepEqual(Row.Data.Reactions, {});
  await Refused(P.Alice.Edit(Path, "back from the dead"));
  await Refused(P.Bob.React(Path, "👍"));
  await Refused(P.Alice.Raw.Commit([{ Kind: "Delete", Path: Path }]));
  await Refused(P.Alice.Raw.Commit([Change(Path, [[["Deleted"], false]])]));
});

Test("group chats: limits, management, leaving, moderation", async function () {
  const P = await Cast();
  const Many = [];
  for (let Index = 0; Index < 24; Index++) Many.push("u" + Index);
  const Big = await P.Alice.Group("Big", Many);
  Assert.ok(Big);
  await Refused(P.Alice.Raw.Commit([Put("Chats/toobig", Object.assign(Model.Group("alice", "Huge", []), { Members: ["alice"].concat(Many, ["u24"]) }))]));
  const Chat = await P.Alice.Group("Crew", ["bob", "carol"]);
  const Place = P.Alice.Places.Chat(Chat);
  await P.Bob.Send(Place, "yo");
  await Refused(P.Dave.Send(Place, "hey"));
  await P.Alice.Invite(Chat, ["dave"]);
  await P.Dave.Send(Place, "hey");
  await Refused(P.Bob.Invite(Chat, ["eve"]));
  await Refused(P.Bob.Rename(Chat, "Bob's"));
  await P.Alice.Rename(Chat, "Crew 2");
  const Rude = await P.Carol.Send(Place, "rude");
  await Refused(P.Bob.Erase(Place.Messages + "/" + Rude));
  await P.Alice.Erase(Place.Messages + "/" + Rude);
  await P.Bob.Leave(Chat);
  await Refused(P.Bob.Send(Place, "back?"));
  await Refused(P.Bob.Messages(Place));
  await Refused(P.Alice.Leave(Chat));
  await Refused(P.Carol.Raw.Commit([Change("Chats/" + Chat, [[["Members"], Model.Remove(["dave"])]])]));
  await P.Alice.Exclude(Chat, "dave");
  await Refused(P.Alice.Hand(Chat, "eve"));
  await P.Alice.Hand(Chat, "carol");
  await P.Alice.Leave(Chat);
  await P.Carol.Rename(Chat, "Carol's crew");
  const Inbox = await P.Carol.Inbox();
  Assert.equal(Inbox[0].Data.Name, "Carol's crew");
});

Test("GC roles: the owner makes admins, toggles who may do each thing, and the rules hold everyone to it", async function () {
  const P = await Cast();
  const Chat = await P.Alice.Group("Crew", ["bob", "carol", "dave", "eve"]);
  const Place = P.Alice.Places.Chat(Chat);
  const Data = async function () { return (await P.Alice.Conversation(Chat)).Data; };
  await P.Bob.Send(Place, "hi");
  await Refused(P.Bob.Rename(Chat, "Mine"));
  await Refused(P.Bob.Invite(Chat, ["eve"]));
  await Refused(P.Bob.Exclude(Chat, "carol"));
  await Refused(P.Bob.Promote(Chat, "bob"));
  await Refused(P.Bob.Permit(Chat, "Send", "Admins"));
  await P.Alice.Promote(Chat, "bob");
  Assert.deepEqual((await Data()).Admins, ["bob"]);
  await P.Bob.Rename(Chat, "Crew Two");
  await P.Bob.Restyle(Chat, "🎸");
  await P.Bob.Exclude(Chat, "eve");
  await P.Bob.Invite(Chat, ["eve"]);
  await Refused(P.Bob.Promote(Chat, "carol"));
  await Refused(P.Bob.Permit(Chat, "Promote", "Admins"));
  await P.Alice.Promote(Chat, "carol");
  await Refused(P.Bob.Exclude(Chat, "carol"));
  await Refused(P.Bob.Exclude(Chat, "alice"));
  await Refused(P.Bob.Raw.Commit([Change("Chats/" + Chat, [[["Owner"], "bob"]])]));
  await P.Alice.Permit(Chat, "Promote", "Admins");
  await P.Bob.Demote(Chat, "carol");
  await P.Bob.Exclude(Chat, "carol");
  Assert.deepEqual((await Data()).Admins, ["bob"]);
  await Refused(P.Bob.Raw.Commit([Change("Chats/" + Chat, [[["Admins"], Model.Union(["zed"])]])]));
  await P.Alice.Permit(Chat, "Send", "Admins");
  Assert.equal((await Data()).Perms.Send, "Admins");
  await Refused(P.Dave.Send(Place, "can I"));
  await P.Bob.Send(Place, "admins only now");
  const Said = await P.Alice.Send(Place, "react to this");
  await P.Alice.Permit(Chat, "React", "Owner");
  await Refused(P.Bob.React(Place.Messages + "/" + Said, "🔥"));
  await P.Alice.React(Place.Messages + "/" + Said, "🔥");
  await P.Alice.Permit(Chat, "Send", "Everyone");
  const Rude = await P.Dave.Send(Place, "rude");
  await Refused(P.Eve.Erase(Place.Messages + "/" + Rude));
  await P.Bob.Erase(Place.Messages + "/" + Rude);
  const Again = await P.Dave.Send(Place, "rude again");
  await P.Alice.Permit(Chat, "Delete", "Owner");
  await Refused(P.Bob.Erase(Place.Messages + "/" + Again));
  await P.Alice.Permit(Chat, "Files", "Admins");
  await Refused(P.Dave.Send(Place, "see file", { Files: ["abcdefghij0123456789"] }));
  await P.Dave.Send(Place, "words are fine");
  await P.Bob.Send(Place, "see file", { Files: ["abcdefghij0123456789"] });
  await P.Alice.Permit(Chat, "Sups", "Admins");
  await Refused(P.Dave.Snap(Chat, Picture(1), ""));
  await P.Bob.Snap(Chat, Picture(2), "");
  await P.Alice.Permit(Chat, "Calls", "Owner");
  await Assert.rejects(P.Bob.Ring(Chat));
  await P.Alice.Permit(Chat, "Edit", "Everyone");
  await P.Dave.Rename(Chat, "Dave's");
  await P.Alice.Permit(Chat, "Add", "Owner");
  await Refused(P.Bob.Invite(Chat, ["carol"]));
  await Assert.rejects(P.Alice.Permit(Chat, "Fly", "Everyone"));
  await Refused(P.Alice.Raw.Commit([Change("Chats/" + Chat, [[["Perms", "Send"], "Nobody"]])]));
  await Refused(P.Alice.Raw.Commit([Change("Chats/" + Chat, [[["Perms", "Fly"], "Everyone"]])]));
  await P.Bob.Leave(Chat);
  Assert.deepEqual((await Data()).Admins, []);
});

Test("servers: joining, invites, bans and ranks", async function () {
  const P = await Cast();
  const Public = await P.Alice.Found("Open House", true, "come in");
  const Private = await P.Alice.Found("Back Room", false, "");
  Assert.equal((await P.Eve.Discover()).length, 1);
  Assert.ok(await P.Eve.Raw.Get("Servers/" + Public));
  await Refused(P.Eve.Raw.Get("Servers/" + Private));
  await P.Bob.Join(Public);
  await Refused(P.Bob.Join(Private));
  await Refused(P.Bob.Summon(Private, 7));
  const Code = await P.Alice.Summon(Private, 7);
  Assert.equal((await P.Bob.Lookup(Code)).Data.Server, Private);
  await Refused(P.Bob.Join(Private, "WrongCode123"));
  await P.Bob.Join(Private, Code);
  await Owner.Commit([Put("Invites/OldCode123", { Server: Private, By: "alice", Created: new Date(Date.now() - 86400000), Expires: new Date(Date.now() - 1000) })]);
  await Refused(P.Carol.Join(Private, "OldCode123"));
  await Refused(P.Carol.Raw.Commit([Put("Servers/" + Private + "/Members/carol", Model.Member("Admin", Code))]));
  await P.Carol.Join(Private, Code);
  await Refused(P.Eve.Raw.Commit([Put("Invites/EveCode123", Model.Invite("eve", Private, 7))]));
  await Refused(P.Alice.Raw.Commit([Put("Invites/FarCode123", Object.assign(Model.Invite("alice", Private, 7), { Expires: new Date(Date.now() + 40 * 86400000) }))]));
  await Refused(P.Alice.Raw.Commit([Change("Invites/" + Code, [[["Server"], Public]])]));
  await Refused(P.Bob.Raw.Query("Invites", { Where: [["Server", "==", Private]] }));
  Assert.equal((await P.Alice.Raw.Query("Invites", { Where: [["Server", "==", Private]], Limit: 50 })).length, 2);
  await Refused(P.Bob.Rank(Private, "carol", "Mod"));
  await P.Alice.Rank(Private, "bob", "Admin");
  await P.Bob.Rank(Private, "carol", "Mod");
  await Refused(P.Bob.Rank(Private, "carol", "Admin"));
  await Refused(P.Carol.Raw.Commit([Change("Servers/" + Private + "/Members/carol", [[["Rank"], "Admin"]])]));
  await P.Carol.Nick(Private, "cc");
  await P.Dave.Join(Public);
  await P.Eve.Join(Public);
  await P.Alice.Rank(Public, "bob", "Mod");
  await P.Bob.Kick(Public, "dave");
  await Refused(P.Bob.Kick(Public, "alice"));
  await Refused(P.Bob.Ban(Public, "eve", "spam"));
  await P.Alice.Ban(Public, "eve", "spam");
  await Refused(P.Eve.Join(Public));
  await P.Alice.Unban(Public, "eve");
  await P.Eve.Join(Public);
  await Refused(P.Eve.Kick(Public, "bob"));
  await P.Eve.Depart(Public);
  await Refused(P.Alice.Depart(Public));
  await P.Alice.Transfer(Private, "bob");
  Assert.equal((await P.Carol.Raw.Get("Servers/" + Private)).Data.Owner, "bob");
  Assert.equal((await P.Carol.Raw.Get("Servers/" + Private + "/Members/alice")).Data.Rank, "Admin");
  await Refused(P.Alice.Transfer(Private, "alice"));
  await Refused(P.Carol.Raw.Commit([Change("Servers/" + Private, [[["Name"], "Mine now"]])]));
  await Refused(P.Alice.Raw.Commit([Change("Servers/" + Private, [[["About"], "unpaced"]])]));
  await P.Alice.Do("Post", "Servers/" + Private, [Change("Servers/" + Private, [[["About"], "new about"]])]);
});

Test("server channels: text, board, comments and moderation", async function () {
  const P = await Cast();
  const Server = await P.Alice.Found("Hub", true, "");
  await P.Bob.Join(Server);
  await P.Carol.Join(Server);
  await P.Alice.Rank(Server, "carol", "Mod");
  const General = (await P.Bob.Channels(Server))[0];
  Assert.equal(General.Data.Name, "general");
  await Refused(P.Bob.Open(Server, "mine", "Text", "", 1));
  const News = await P.Alice.Open(Server, "news", "Board", "official", 1);
  const Text = P.Bob.Places.Channel(Server, General.Id, false);
  const Bad = await P.Bob.Send(Text, "spam spam");
  await P.Carol.Erase(Text.Messages + "/" + Bad);
  await Refused(P.Eve.Send(Text, "outsider"));
  await Refused(P.Eve.Messages(Text));
  const Board = P.Bob.Places.Channel(Server, News, true);
  await Refused(P.Bob.Send(Board, "I am not staff"));
  const Update = await P.Alice.Send(Board, "v2 is out", { Files: [] });
  await P.Bob.React(Board.Messages + "/" + Update, "🎉");
  const Thread = P.Bob.Places.Comments(Board.Messages + "/" + Update);
  const Comment = await P.Bob.Send(Thread, "nice");
  await Refused(P.Bob.Erase(Board.Messages + "/" + Update));
  await P.Carol.Erase(Thread.Messages + "/" + Comment);
  await P.Alice.Erase(Board.Messages + "/" + Update);
  await Refused(P.Bob.Send(Thread, "too late"));
  await P.Alice.Close(Server, News);
  Assert.equal((await P.Bob.Channels(Server)).length, 1);
});

Test("main board: admins post, everyone reacts and comments", async function () {
  const P = await Cast();
  await Refused(P.Bob.Post("Hello", "not admin"));
  await Crown("alice");
  Assert.equal(await P.Alice.Admin(), true);
  const Post = await P.Alice.Post("Sup 26.12.1", "First release notes", []);
  await P.Bob.React("Board/" + Post, "❤️");
  const Comments = P.Bob.Places.Comments("Board/" + Post);
  const Mine = await P.Bob.Send(Comments, "congrats");
  await P.Bob.Edit(Comments.Messages + "/" + Mine, "congrats!!", Model.Limits.Comment);
  await Refused(P.Bob.Amend(Post, "Hacked", "x", []));
  await Refused(P.Bob.Pin(Post, true));
  await P.Alice.Pin(Post, true);
  const Second = await P.Alice.Post("Later", "second", []);
  const Board = await P.Carol.Board();
  Assert.equal(Board[0].Id, Post);
  Assert.equal(Board.length, 2);
  await P.Alice.Amend(Second, "Later, edited", "second", []);
  await P.Alice.Erase(Comments.Messages + "/" + Mine);
  await P.Alice.Unpost(Post);
  Assert.equal((await P.Carol.Raw.Get("Board/" + Post)).Data.Deleted, true);
  await Refused(P.Bob.Send(Comments, "too late"));
});

Test("stacks: drafts, publishing, comments, moderation", async function () {
  const P = await Cast();
  const Draft = await P.Alice.Draft("My first stack", "a subtitle", "Body text", ["intro"], null, false);
  await Refused(P.Bob.Raw.Get("Articles/" + Draft));
  await Refused(P.Bob.Send(P.Bob.Places.Comments("Articles/" + Draft), "early"));
  Assert.equal((await P.Alice.Drafts()).length, 1);
  await Refused(P.Bob.Raw.Query("Articles", { Where: [["Author", "==", "alice"]] }));
  await P.Alice.Publish(Draft);
  const Feed = await P.Bob.Feed();
  Assert.equal(Feed.length, 1);
  Assert.ok(Feed[0].Data.Published > 0);
  Assert.equal((await P.Bob.Feed(10, "intro")).length, 1);
  Assert.equal((await P.Bob.Feed(10, "other")).length, 0);
  await P.Bob.React("Articles/" + Draft, "👏");
  const Comments = P.Bob.Places.Comments("Articles/" + Draft);
  const Note = await P.Bob.Send(Comments, "great read");
  await Refused(P.Bob.Revise(Draft, "Bob's now", "", "x", [], null));
  await P.Alice.Revise(Draft, "My first stack, revised", "a subtitle", "Body text v2", ["intro", "sup"], null);
  await P.Alice.Erase(Comments.Messages + "/" + Note);
  await Refused(P.Alice.Raw.Commit([Change("Articles/" + Draft, [[["Published"], new Date(0)]])]));
  await P.Alice.Unpublish(Draft);
  await Refused(P.Bob.Raw.Get("Articles/" + Draft));
  await P.Alice.Publish(Draft);
  await Refused(P.Bob.Retract(Draft));
  await Crown("carol");
  await P.Carol.Retract(Draft);
  const Gone = await P.Bob.Raw.Get("Articles/" + Draft);
  Assert.equal(Gone.Data.Deleted, true);
  Assert.equal(Gone.Data.Body, "");
  await Refused(P.Alice.Revise(Draft, "revive", "", "x", [], null));
});

Test("forums: organization, threads, replies, locking", async function () {
  const P = await Cast();
  await Refused(P.Bob.Forum("Help", "", ["General"], []));
  await Crown("alice");
  const Forum = await P.Alice.Forum("Help", "ask anything", ["General", "Bugs"], ["carol"]);
  await Refused(P.Bob.Raw.Commit([Put("Forums/" + Forum + "/Threads/t1", Model.Thread("bob", "Nope", "title", "text"))]));
  const Thread = await P.Bob.Thread(Forum, "Bugs", "Crash on start", "it crashes", ["mac"]);
  const Place = P.Dave.Places.Thread(Forum, Thread);
  await P.Dave.Send(Place, "same here");
  await P.Eve.Send(Place, "me too");
  let Topic = await P.Bob.Raw.Get("Forums/" + Forum + "/Threads/" + Thread);
  Assert.equal(Topic.Data.Replies, 2);
  await Refused(P.Dave.Raw.Commit([Put(Place.Messages + "/sneak", Model.Message("dave", "no bump"))]));
  await Refused(P.Dave.Raw.Commit([Change("Forums/" + Forum + "/Threads/" + Thread, [[["Updated"], Model.Now], [["Replies"], Model.Increment(5)], [["Last"], Topic.Data.Last]])]));
  await Refused(P.Dave.Moderate(Forum, Thread, { Locked: true }));
  await P.Carol.Moderate(Forum, Thread, { Locked: true, Pinned: true });
  await Refused(P.Dave.Send(Place, "locked?"));
  await P.Carol.Moderate(Forum, Thread, { Locked: false });
  await Refused(P.Carol.Moderate(Forum, Thread, { Category: "Nowhere" }));
  await P.Carol.Moderate(Forum, Thread, { Category: "General" });
  Assert.equal((await P.Eve.Threads(Forum, "General")).length, 1);
  await P.Bob.Rethread(Forum, Thread, "Crash on start (macOS)", "it crashes on launch", ["mac"]);
  await Refused(P.Dave.Rethread(Forum, Thread, "mine", "mine", []));
  await P.Carol.Unthread(Forum, Thread);
  await Refused(P.Dave.Send(Place, "after delete"));
  Topic = await P.Bob.Raw.Get("Forums/" + Forum + "/Threads/" + Thread);
  Assert.equal(Topic.Data.Deleted, true);
});

Test("files: chunked uploads and scoped access", async function () {
  const P = await Cast();
  const Bytes = new Uint8Array(600000);
  for (let Index = 0; Index < Bytes.length; Index++) Bytes[Index] = (Index * 31) % 251;
  const Public = await P.Alice.Upload("photo.png", "image/png", Bytes, "Public");
  const Back = await P.Eve.Download(Public);
  Assert.equal(Back.Name, "photo.png");
  Assert.equal(Back.Bytes.length, Bytes.length);
  Assert.deepEqual(Buffer.from(Back.Bytes), Buffer.from(Bytes));
  const Chat = await P.Alice.Direct("bob");
  const Secret = await P.Alice.Upload("notes.txt", "text/plain", new TextEncoder().encode("for bob only"), "Chat/" + Chat);
  Assert.equal(new TextDecoder().decode((await P.Bob.Download(Secret)).Bytes), "for bob only");
  await Refused(P.Eve.Download(Secret));
  await Refused(P.Eve.Raw.Get("Files/" + Secret + "/Chunks/0"));
  await Refused(P.Eve.Upload("x.txt", "text/plain", new Uint8Array(3), "Chat/" + Chat));
  await Refused(P.Alice.Raw.Commit([Put("Files/" + Public + "/Chunks/5", { Data: "AAAA" })]));
  await Refused(P.Eve.Raw.Commit([Put("Files/" + Public + "/Chunks/0", { Data: "AAAA" })]));
  await Refused(P.Alice.Raw.Commit([Put("Files/liar", Object.assign(Model.File("alice", "a", "b", 10, "Public"), { Chunks: 3 }))]));
  await Refused(P.Eve.Forget(Public));
  await P.Alice.Forget(Public);
  await Refused(P.Eve.Download(Public));
});

Test("files: chunks are stored as raw bytes, never as text, and the last chunk holds only the remainder", async function () {
  const P = await Cast();
  const Bytes = new Uint8Array(524288 + 7).fill(9);
  const Id = await P.Alice.Upload("big.bin", "application/octet-stream", Bytes, "Public");
  const First = await P.Bob.Raw.Get("Files/" + Id + "/Chunks/0");
  Assert.equal(Object.prototype.toString.call(First.Data.Data), "[object Uint8Array]");
  Assert.equal(First.Data.Data.length, 524288);
  Assert.equal((await P.Bob.Raw.Get("Files/" + Id + "/Chunks/1")).Data.Data.length, 7);
  Assert.equal((await P.Bob.Download(Id)).Bytes.length, Bytes.length);
  const Sheet = "Files/" + "Manual" + Date.now().toString(36).padStart(14, "x").slice(0, 14);
  await P.Alice.Do("File", Sheet, [Put(Sheet, Model.File("alice", "t.txt", "text/plain", 4, "Public"))]);
  await Refused(P.Alice.Do("Chunk", Sheet + "/Chunks/0", [Put(Sheet + "/Chunks/0", { Data: "AAAA" })]));
  await Refused(P.Alice.Do("Chunk", Sheet + "/Chunks/0", [Put(Sheet + "/Chunks/0", { Data: new Uint8Array(524289) })]));
  await P.Alice.Do("Chunk", Sheet + "/Chunks/0", [Put(Sheet + "/Chunks/0", { Data: new Uint8Array([1, 2, 3, 4]) })]);
  Assert.deepEqual(Array.from((await P.Bob.Download(Sheet.split("/")[1])).Bytes), [1, 2, 3, 4]);
});

Test("membership index, forum list, blocked list, invites, bans and file meta", async function () {
  const P = await Cast();
  await Crown("alice");
  const Public = await P.Alice.Found("Open House", true, "");
  const Private = await P.Alice.Found("Back Room", false, "");
  {
    Assert.deepEqual((await P.Alice.Mine()).map(function (Row) { return Row.Id; }).sort(), [Public, Private].sort());
  }
  Assert.deepEqual(await P.Bob.Mine(), []);
  await P.Bob.Join(Public);
  const Mine = await P.Bob.Mine();
  Assert.equal(Mine.length, 1);
  Assert.equal(Mine[0].Seat.Rank, "Member");
  Assert.equal(Mine[0].Data.Name, "Open House");
  await Refused(P.Bob.Raw.Commit([Put("Users/bob/Joined/" + Private, { At: Model.Now })]));
  await Refused(P.Eve.Raw.Commit([Put("Users/bob/Joined/" + Public, { At: Model.Now })]));
  await P.Alice.Kick(Public, "bob");
  Assert.deepEqual(await P.Bob.Mine(), []);
  {
    Assert.equal((await P.Bob.Raw.Query("Users/bob/Joined", { Limit: 50 })).length, 0);
  }
  await P.Bob.Join(Public);
  Assert.equal((await P.Bob.Mine()).length, 1);
  await P.Bob.Depart(Public);
  Assert.deepEqual(await P.Bob.Mine(), []);
  await Refused(P.Bob.Raw.Query("Users/alice/Joined", {}));
  await P.Alice.Forum("Hall", "", ["General"]);
  Assert.equal((await P.Bob.Forums()).length, 1);
  await P.Bob.Block("eve");
  Assert.deepEqual((await P.Bob.Blocked()).map(function (Row) { return Row.Id; }), ["eve"]);
  await Refused(P.Eve.Raw.Query("Users/bob/Blocks", {}));
  const Code = await P.Alice.Summon(Private, 7);
  Assert.equal((await P.Alice.Invites(Private)).length, 1);
  await Refused(P.Bob.Invites(Private));
  await P.Alice.Ban(Public, "eve", "spam");
  Assert.deepEqual((await P.Alice.Banned(Public)).map(function (Row) { return Row.Id; }), ["eve"]);
  await Refused(P.Eve.Banned(Public));
  const Id = await P.Alice.Upload("a.txt", "text/plain", new Uint8Array([1, 2, 3]), "Public");
  const Meta = await P.Bob.Meta(Id);
  Assert.equal(Meta.Name, "a.txt");
  Assert.equal(await P.Bob.Meta("Nothing"), null);
  Assert.ok(Code);
});

Test("terms agreement: each person records their own, once per version, readable only by them", async function () {
  const P = await Cast();
  await P.Alice.Agree("26.12.1");
  const Mine = await P.Alice.Agreed("26.12.1");
  Assert.equal(Mine.Version, "26.12.1");
  Assert.ok(Mine.At > 0);
  Assert.equal(await P.Alice.Agreed("27.01.1"), null);
  await P.Alice.Agree("27.01.1");
  await Refused(P.Alice.Agree("26.12.1"));
  await Refused(P.Bob.Raw.Commit([Put("Users/alice/Terms/26.12.2", { Version: "26.12.2", At: Model.Now })]));
  await Refused(P.Bob.Raw.Get("Users/alice/Terms/26.12.1"));
  await Refused(P.Alice.Raw.Commit([Put("Users/alice/Terms/26.12.3", { Version: "26.12.9", At: Model.Now })]));
  await Refused(P.Alice.Raw.Commit([Put("Users/alice/Terms/bad", { Version: "bad", At: Model.Now })]));
  await Refused(P.Alice.Raw.Commit([Put("Users/alice/Terms/26.12.4", { Version: "26.12.4", At: Model.Now, Extra: 1 })]));
  await Refused(P.Alice.Raw.Commit([Change("Users/alice/Terms/26.12.1", [[["Version"], "26.12.1"]])]));
  await Refused(P.Alice.Raw.Commit([{ Kind: "Delete", Path: "Users/alice/Terms/26.12.1" }]));
  {
    Assert.throws(function () { P.Alice.Agree("v1"); }, { Code: "Invalid" });
  }
});

const Picture = function (Seed) {
  const Bytes = Buffer.alloc(300, Seed || 7);
  Bytes.set([0xff, 0xd8, 0xff, 0xe0]);
  return Bytes.toString("base64");
};

Test("sups: a picture sent to a solo is seen once and then gone", async function () {
  const P = await Cast();
  const Chat = await P.Alice.Direct("bob");
  const Image = Picture(3);
  const Id = await P.Alice.Snap(Chat, Image, "look");
  const Waiting = await P.Bob.Waiting();
  Assert.deepEqual(Waiting.map(function (Item) { return Item.Id + ":" + Item.Chat + ":" + Item.Data.Caption + ":" + Item.Data.Author; }), [Id + ":" + Chat + ":look:alice"]);
  Assert.equal((await P.Alice.Waiting()).length, 0);
  Assert.ok(!("Image" in Waiting[0].Data));
  Assert.equal(await P.Alice.Peek(Chat, Id), null);
  const Seen = await P.Bob.Peek(Chat, Id);
  Assert.equal(Seen.Image, Image);
  Assert.equal(Seen.Author, "alice");
  Assert.equal(Seen.Caption, "look");
  Assert.equal(await P.Bob.Peek(Chat, Id), null);
  Assert.equal((await P.Bob.Waiting()).length, 0);
  Assert.equal((await P.Alice.Sups(Chat)).length, 0);
  Assert.equal(await P.Alice.Raw.Get("Chats/" + Chat + "/Sups/" + Id + "/Body/Image"), null);
});

Test("sups: in a squad it stays until every other member has opened it", async function () {
  const P = await Cast();
  const Chat = await P.Alice.Group("Crew", ["bob", "carol"]);
  const Id = await P.Alice.Snap(Chat, Picture(5), "");
  Assert.equal((await P.Bob.Waiting()).length, 1);
  Assert.equal((await P.Carol.Waiting()).length, 1);
  Assert.equal((await P.Bob.Peek(Chat, Id)).Image, Picture(5));
  Assert.equal((await P.Bob.Waiting()).length, 0);
  Assert.equal((await P.Carol.Waiting()).length, 1);
  const Still = await P.Alice.Sups(Chat);
  Assert.deepEqual(Still[0].Data.Opened, ["bob"]);
  Assert.equal((await P.Carol.Peek(Chat, Id)).Image, Picture(5));
  Assert.equal((await P.Alice.Sups(Chat)).length, 0);
});

Test("sups: only members send and see them, shapes are checked, and only the sender can unsend early", async function () {
  const P = await Cast();
  const Chat = await P.Alice.Direct("bob");
  const Id = await P.Alice.Snap(Chat, Picture(1), "hi");
  const Door = "Chats/" + Chat + "/Sups/" + Id;
  await Refused(P.Carol.Snap(Chat, Picture(1), "let me in"));
  await Refused(P.Carol.Sups(Chat));
  await Refused(P.Carol.Raw.Get(Door + "/Body/Image"));
  await Assert.rejects(P.Alice.Snap(Chat, "short", ""), function (Problem) { return Problem.Code === "Invalid"; });
  await Assert.rejects(P.Alice.Snap(Chat, "!".repeat(400), ""), function (Problem) { return Problem.Code === "Invalid"; });
  await Assert.rejects(P.Alice.Snap(Chat, "A".repeat(Model.Limits.Sup + 4), ""), function (Problem) { return Problem.Code === "Invalid"; });
  await Assert.rejects(P.Alice.Snap(Chat, Picture(1), "x".repeat(Model.Limits.Caption + 1)), function (Problem) { return Problem.Code === "Invalid"; });
  const Sneaky = Model.Sup("alice", Picture(2), "");
  await Refused(P.Alice.Raw.Commit([Put("Chats/" + Chat + "/Sups/forged", Object.assign({}, Sneaky, { Size: 999 })), Put("Chats/" + Chat + "/Sups/forged/Body/Image", { Image: Picture(2) })]));
  await Refused(P.Alice.Raw.Commit([Put("Chats/" + Chat + "/Sups/forged2", Object.assign({}, Sneaky, { Author: "bob" })), Put("Chats/" + Chat + "/Sups/forged2/Body/Image", { Image: Picture(2) })]));
  await Refused(P.Alice.Raw.Commit([Put("Chats/" + Chat + "/Sups/forged3", Object.assign({}, Sneaky, { Opened: ["bob"] })), Put("Chats/" + Chat + "/Sups/forged3/Body/Image", { Image: Picture(2) })]));
  await Refused(P.Bob.Raw.Commit([Change(Door, [[["Caption"], "changed"]])]));
  await Refused(P.Alice.Raw.Commit([Change(Door, [[["Opened"], Model.Union(["alice"])]])]));
  await Refused(P.Bob.Raw.Commit([Change(Door, [[["Opened"], Model.Union(["carol"])]])]));
  await Refused(P.Bob.Raw.Commit([Drop(Door + "/Body/Image"), Drop(Door)]));
  await Refused(P.Carol.Raw.Commit([Drop(Door + "/Body/Image"), Drop(Door)]));
  await P.Alice.Unsend(Chat, Id);
  Assert.equal((await P.Bob.Waiting()).length, 0);
});

Test("sups: a blocked person cannot send one to a solo", async function () {
  const P = await Cast();
  const Chat = await P.Alice.Direct("bob");
  await P.Bob.Block("alice");
  await Refused(P.Alice.Snap(Chat, Picture(4), ""));
});

Test("weeks: your photos are kept by week, friends who added you see them, nobody else does, and only you add or remove them", async function () {
  const P = await Cast();
  const Image = Picture(4);
  const Id = await P.Alice.Keep(Image, "");
  const Mine = await P.Alice.Moments("alice");
  Assert.equal(Mine.length, 1);
  Assert.equal(Mine[0].Data.Week, Model.Week(Date.now()));
  Assert.equal(Mine[0].Data.Size, Image.length);
  Assert.ok(!("Image" in Mine[0].Data));
  Assert.equal(await P.Alice.Develop("alice", Id), Image);
  await Refused(P.Bob.Moments("alice"));
  await Refused(P.Bob.Develop("alice", Id));
  Assert.deepEqual(await P.Bob.Weeks(), []);
  await P.Alice.Befriend("bob");
  await P.Bob.Befriend("alice");
  await P.Bob.Befriend("carol");
  Assert.equal((await P.Bob.Moments("alice")).length, 1);
  Assert.equal(await P.Bob.Develop("alice", Id), Image);
  Assert.deepEqual((await P.Bob.Weeks()).map(function (Each) { return Each.Uid + ":" + Each.Rows.length; }), ["alice:1"]);
  await Refused(P.Carol.Moments("alice"));
  await P.Alice.Block("bob");
  await Refused(P.Bob.Moments("alice"));
  await Refused(P.Bob.Raw.Commit([Put("Users/alice/Moments/x", Model.Moment(Model.Week(Date.now()), Image, "")), Put("Users/alice/Moments/x/Body/Image", { Image: Image })]));
  await Refused(P.Alice.Raw.Commit([Put("Users/alice/Moments/y/Body/Image", { Image: Image })]));
  await Refused(P.Alice.Raw.Commit([Change("Users/alice/Moments/" + Id, [[["Week"], "2020-01-06"]])]));
  await Refused(P.Bob.Raw.Commit([{ Kind: "Delete", Path: "Users/alice/Moments/" + Id }]));
  Assert.throws(function () { Model.Moment("this week", Image, ""); });
  await P.Alice.Discard(Id);
  Assert.equal((await P.Alice.Moments("alice")).length, 0);
  Assert.equal(Model.Week(new Date(2026, 11, 10, 15).getTime()), "2026-12-07");
  Assert.equal(Model.Week(new Date(2026, 11, 13, 23).getTime()), "2026-12-07");
  Assert.equal(Model.Week(new Date(2026, 11, 14, 1).getTime()), "2026-12-14");
});

Test("contacts: private to their owner, nickname and note within limits, only real people, and presence only from yourself", async function () {
  const P = await Cast();
  await P.Alice.Befriend("bob");
  await P.Alice.Befriend("carol");
  Assert.deepEqual((await P.Alice.Contacts()).map(function (Row) { return Row.Id; }).sort(), ["bob", "carol"]);
  await Refused(P.Bob.Raw.Query("Users/alice/Contacts", {}));
  await Refused(P.Bob.Raw.Commit([Put("Users/alice/Contacts/dave", { Nick: "", Note: "", At: Model.Now })]));
  await Refused(P.Alice.Raw.Commit([Put("Users/alice/Contacts/ghost", { Nick: "", Note: "", At: Model.Now })]));
  await Refused(P.Alice.Raw.Commit([Put("Users/alice/Contacts/alice", { Nick: "", Note: "", At: Model.Now })]));
  Assert.throws(function () { P.Alice.Befriend("alice"); });
  await P.Alice.Relabel("bob", "  Bobby ", "met at the hike");
  const Bob = (await P.Alice.Contacts()).find(function (Row) { return Row.Id === "bob"; });
  Assert.equal(Bob.Data.Nick, "Bobby");
  Assert.equal(Bob.Data.Note, "met at the hike");
  Assert.throws(function () { P.Alice.Relabel("bob", "x".repeat(41), ""); });
  await Refused(P.Alice.Raw.Commit([Change("Users/alice/Contacts/bob", [[["Nick"], "x".repeat(41)]])]));
  await Refused(P.Alice.Raw.Commit([Change("Users/alice/Contacts/bob", [[["At"], 5]])]));
  await P.Alice.Unfriend("carol");
  Assert.deepEqual((await P.Alice.Contacts()).map(function (Row) { return Row.Id; }), ["bob"]);
  Assert.equal(await P.Alice.Presence("bob"), null);
  await P.Bob.Beat();
  const At = await P.Alice.Presence("bob");
  Assert.ok(Math.abs(Date.now() - At) < 60000);
  await Refused(P.Alice.Raw.Commit([Put("Presence/bob", { At: Model.Now })]));
  await Refused(P.Bob.Raw.Commit([Put("Presence/bob", { At: 0 })]));
});

Test("emoji faces: your own up to 16 characters, and a GC's changed only by its owner", async function () {
  const P = await Cast();
  await P.Alice.Reprofile("Alice", "", "🦊");
  Assert.equal((await P.Bob.Person("alice")).Avatar, "🦊");
  Assert.throws(function () { P.Alice.Reprofile("Alice", "", "x".repeat(65)); });
  await Refused(P.Alice.Raw.Commit([Change("Users/alice", [[["Avatar"], "x".repeat(65)]])]));
  const Chat = await P.Alice.Group("Trio", ["bob"]);
  await P.Alice.Restyle(Chat, "🚀");
  Assert.equal((await P.Bob.Conversation(Chat)).Data.Emoji, "🚀");
  await Refused(P.Bob.Restyle(Chat, "🐸"));
  await Refused(P.Alice.Raw.Commit([Change("Chats/" + Chat, [[["Emoji"], "x".repeat(17)]])]));
  Assert.throws(function () { P.Alice.Restyle(Chat, ""); });
  const Direct = await P.Alice.Direct("bob");
  await Refused(P.Alice.Restyle(Direct, "🐸"));
});

Test("photo faces: a public upload becomes your face, a new one or an emoji forgets the old file", async function () {
  const P = await Cast();
  const Jpeg = function (Size, Fill) { const Bytes = new Uint8Array(Size).fill(Fill); Bytes.set([0xff, 0xd8, 0xff, 0xe0]); return Bytes; };
  const Bytes = Jpeg(5000, 7);
  const First = await P.Alice.Picture(Bytes, "image/jpeg");
  Assert.ok(Model.Photo(First));
  Assert.equal((await P.Bob.Person("alice")).Avatar, First);
  Assert.equal((await P.Eve.Download(First)).Bytes.length, 5000);
  const Second = await P.Alice.Picture(Jpeg(4000, 9), "image/jpeg");
  await Assert.rejects(P.Alice.Picture(new Uint8Array(4000).fill(9), "image/jpeg"), function (Problem) { return Problem.Code === "Blocked"; });
  Assert.equal((await P.Bob.Person("alice")).Avatar, Second);
  await Assert.rejects(P.Bob.Download(First));
  await P.Alice.Unpicture("🦊");
  Assert.equal((await P.Bob.Person("alice")).Avatar, "🦊");
  await Assert.rejects(P.Bob.Download(Second));
  await Assert.rejects(P.Alice.Picture(Jpeg(400001, 1), "image/jpeg"));
  await Assert.rejects(P.Alice.Picture(new Uint8Array(0), "image/jpeg"));
});

Test("GC photos: only the owner sets one, members can see it, outsiders cannot, and an emoji or a new photo forgets the old file", async function () {
  const P = await Cast();
  const Jpeg = function (Size, Fill) { const Bytes = new Uint8Array(Size).fill(Fill); Bytes.set([0xff, 0xd8, 0xff, 0xe0]); return Bytes; };
  const Chat = await P.Alice.Group("Trio", ["bob"]);
  const First = await P.Alice.Repicture(Chat, Jpeg(5000, 7), "image/jpeg");
  Assert.ok(Model.Photo(First));
  Assert.equal((await P.Bob.Conversation(Chat)).Data.Emoji, First);
  Assert.equal((await P.Bob.Download(First)).Bytes.length, 5000);
  await Assert.rejects(P.Eve.Download(First));
  await Assert.rejects(P.Bob.Repicture(Chat, Jpeg(5000, 3), "image/jpeg"));
  await Refused(P.Bob.Raw.Commit([Change("Chats/" + Chat, [[["Emoji"], First]])]));
  await Assert.rejects(P.Alice.Repicture(Chat, new Uint8Array(4000).fill(9), "image/jpeg"), function (Problem) { return Problem.Code === "Blocked"; });
  const Second = await P.Alice.Repicture(Chat, Jpeg(4000, 9), "image/jpeg");
  await Assert.rejects(P.Bob.Download(First));
  await P.Alice.Restyle(Chat, "🚀");
  Assert.equal((await P.Bob.Conversation(Chat)).Data.Emoji, "🚀");
  await Assert.rejects(P.Bob.Download(Second));
  const Direct = await P.Alice.Direct("bob");
  await Assert.rejects(P.Alice.Repicture(Direct, Jpeg(4000, 9), "image/jpeg"));
  await Assert.rejects(P.Alice.Repicture("Team", Jpeg(4000, 9), "image/jpeg"));
});

Test("Team Sup: everyone has it without being a member, only admins send, edit or delete there, nobody reacts, leaves, renames, calls or sends Sups", async function () {
  const P = await Cast();
  await Crown("alice");
  const Rows = await P.Bob.Inbox();
  Assert.deepEqual(Rows.map(function (Row) { return Row.Id; }), ["Team"]);
  Assert.equal(Rows[0].Data.Name, "Team Sup");
  Assert.equal(Rows[0].Data.Kind, "Team");
  Assert.deepEqual(Rows[0].Data.Members, []);
  const Place = P.Bob.Places.Chat("Team");
  await Refused(P.Bob.Send(Place, "let me post"));
  const Said = await P.Alice.Send(P.Alice.Places.Chat("Team"), "Welcome to Sup");
  Assert.deepEqual((await P.Carol.Messages(Place)).map(function (Row) { return Row.Data.Text; }), ["Welcome to Sup"]);
  Assert.equal((await P.Carol.Inbox())[0].Id, "Team");
  await Refused(P.Bob.React(Place.Messages + "/" + Said, "👍"));
  await Refused(P.Bob.Erase(Place.Messages + "/" + Said));
  await P.Alice.Edit(Place.Messages + "/" + Said, "Welcome to Sup!", 4000);
  Assert.equal((await P.Eve.Messages(Place))[0].Data.Text, "Welcome to Sup!");
  await Refused(P.Bob.Leave("Team"));
  await Refused(P.Bob.Rename("Team", "Mine Now"));
  await Refused(P.Bob.Raw.Commit([Put("Chats/Team", Model.Group("bob", "Team", []))]));
  await Refused(P.Bob.Snap("Team", Picture(1), ""));
  await Assert.rejects(P.Bob.Ring("Team"));
});

Test("block list: slurs, sex and self harm are refused by the client, and evasions written straight to the database are refused by the rules; cursing is fine everywhere", async function () {
  const P = await Cast();
  const Chat = await P.Alice.Direct("bob");
  const Place = P.Alice.Places.Chat(Chat);
  const Blocked = function (Problem) { return Problem.Code === "Blocked"; };
  const Slur = Buffer.from("bmlnZ2Vy", "base64").toString();
  await Assert.rejects(P.Alice.Send(Place, "you " + Slur), Blocked);
  await Assert.rejects(P.Alice.Send(Place, "send nudes"), Blocked);
  await Assert.rejects(P.Alice.Send(Place, "k y s"), Blocked);
  await P.Alice.Send(Place, "this traffic is shit");
  await P.Alice.Inbox();
  await P.Alice.Send(P.Alice.Places.Chat(await P.Alice.Direct("bob")), "this traffic is fucking shit");
  await P.Alice.Group("damn crew", ["bob"]);
  Assert.throws(function () { P.Alice.Reprofile("Alice", "kys", null); }, Blocked);
  let Count = 0;
  const Raw = function (Text) {
    const Id = "raw" + (++Count);
    const Note = Object.assign(Model.Message("alice", "fine", [], null, 4000), { Text: Text });
    return P.Alice.Do("Send", Place.Messages + "/" + Id, [Put(Place.Messages + "/" + Id, Note), Change("Chats/" + Chat, [[["Updated"], Model.Now], [["Last"], Id]])]);
  };
  const Evasions = ["you " + Slur, "N I G G E R", "n.i.g.g.e.r", "nig ger", "n1gg3r", "n!gg3r", "niiiigggger", Slur.replace("i", "\u0456"), "n\u200bi\u200bgger", "n\u0336i\u0336g\u0336g\u0336e\u0336r", "\uff4e\uff49\uff47\uff47\uff45\uff52", "\u{1D427}\u{1D422}\u{1D420}\u{1D420}\u{1D41E}\u{1D42B}", "\u24DD\u24D8\u24D6\u24D6\u24D4\u24E1", "\u0274\u026A\u0262\u0262\u1D07\u0280", "n\u00ECgg\u00E9r", "f4g", "f a g", "k1ke", "c00n", "kys", "k.y.s", "kill your self", "k1ll y0urse1f", "send nudes", "p0rn", "l0li"];
  for (const Text of Evasions) await Refused(Raw(Text));
  for (const Text of ["lol!", "lol i was joking", "pros and cons", "Nigeria is big", "spic and span", "a torpedo", "fuck this shit", "the grape is ripe"]) await Raw(Text);
  await Refused(P.Alice.Do("Profile", "Users/alice", [Change("Users/alice", [[["Bio"], "i am a " + Slur]])]));
  await Refused(P.Alice.Do("Profile", "Users/alice", [Change("Users/alice", [[["Name"], "kill your self"]])]));
  await P.Alice.Do("Profile", "Users/alice", [Change("Users/alice", [[["Bio"], "what the hell, damn it"]])]);
});

Test("banned pictures: only admins ban a print, and a near copy of a banned picture is refused", async function () {
  const P = await Cast();
  await Crown("alice");
  await Refused(P.Bob.Forbid("00ff00ff00ff00ff"));
  await P.Alice.Forbid("00ff00ff00ff00ff");
  Assert.deepEqual(await P.Bob.Prints(), ["00ff00ff00ff00ff"]);
  const Jpeg = new Uint8Array(3000).fill(3);
  Jpeg.set([0xff, 0xd8, 0xff, 0xe0]);
  await Assert.rejects(P.Bob.Picture(Jpeg, "image/jpeg", "00ff00ff00ff00fe"), function (Problem) { return Problem.Code === "Blocked"; });
  Assert.ok(Model.Photo(await P.Bob.Picture(Jpeg, "image/jpeg", "ffffffff00000000")));
  await Refused(P.Alice.Raw.Commit([Put("Banned/nothex", { At: Model.Now, By: "alice" })]));
  const Chat = await P.Bob.Direct("carol");
  await Assert.rejects(P.Bob.Snap(Chat, Picture(5), "", "00ff00ff00ff00fe"), function (Problem) { return Problem.Code === "Blocked"; });
  await Assert.rejects(P.Bob.Keep(Picture(5), "", "00ff00ff00ff00fe"), function (Problem) { return Problem.Code === "Blocked"; });
  await Assert.rejects(P.Bob.Snap(Chat, Buffer.alloc(300, 1).toString("base64"), ""), function (Problem) { return Problem.Code === "Blocked"; });
  Assert.ok(await P.Bob.Snap(Chat, Picture(5), "", "ffffffff00000000"));
  Assert.ok(await P.Bob.Keep(Picture(5), "", "ffffffff00000000"));
  Assert.equal((await P.Carol.Waiting()).length, 1);
});

Test("read receipts left Firestore: there is no Reads collection to write or read", async function () {
  const P = await Cast();
  const Chat = await P.Alice.Direct("bob");
  Assert.equal(P.Bob.Read, undefined);
  await Refused(P.Bob.Raw.Commit([Put("Chats/" + Chat + "/Reads/bob", { At: Model.Now })]));
  await Refused(P.Bob.Raw.Query("Chats/" + Chat + "/Reads", { Limit: 50 }));
});

Test("live room keys: every chat has one, only members read it, older chats arm once, and leaving or removal retires it", async function () {
  const P = await Cast();
  const Key = /^[A-Za-z0-9]{20}$/;
  await Assert.rejects(P.Eve.Room("Team"));

  const Chat = await P.Alice.Direct("bob");
  const Pair = await P.Alice.Room(Chat);
  Assert.match(Pair, Key);
  Assert.equal(await P.Bob.Room(Chat), Pair);
  await Refused(P.Carol.Room(Chat));
  await Refused(P.Carol.Raw.Commit([Put("Chats/" + Model.DirectId("carol", "eve"), Model.Direct("carol", "eve"))]));
  await Refused(P.Carol.Raw.Commit([Put("Chats/" + Model.DirectId("carol", "eve"), Model.Direct("carol", "eve", "short"))]));
  await Refused(P.Bob.Raw.Commit([Change("Chats/" + Chat, [[["Live"], "AbCdEfGhIjKlMnOpQrSt"]])]));
  await Refused(P.Bob.Raw.Commit([Change("Chats/" + Chat, [[["Live"], null]])]));
  Assert.equal(await P.Bob.Room(Chat), Pair);

  const Group = await P.Alice.Group("Crew", ["bob", "carol", "dave"]);
  const First = await P.Carol.Room(Group);
  Assert.match(First, Key);
  Assert.notEqual(First, Pair);
  await Refused(P.Eve.Room(Group));

  await Refused(P.Carol.Raw.Commit([Change("Chats/" + Group, [[["Members"], Model.Remove(["carol"])]])]));
  await P.Carol.Leave(Group);
  await Refused(P.Carol.Room(Group));
  const Second = await P.Bob.Room(Group);
  Assert.match(Second, Key);
  Assert.notEqual(Second, First);
  Assert.equal(await P.Dave.Room(Group), Second);

  await P.Alice.Exclude(Group, "dave");
  await Refused(P.Dave.Room(Group));
  const Third = await P.Bob.Room(Group);
  Assert.notEqual(Third, Second);
  Assert.equal(await P.Alice.Room(Group), Third);

  const Old = Model.Group("alice", "Old", ["bob", "eve"]);
  delete Old.Live;
  await Owner.Commit([Put("Chats/oldchat", Old)]);
  const Raced = await Promise.all([P.Bob.Room("oldchat"), P.Eve.Room("oldchat"), P.Alice.Room("oldchat")]);
  Raced.forEach(function (Value) { Assert.match(Value, Key); });
  const Settled = await P.Bob.Room("oldchat");
  Assert.ok(Raced.indexOf(Settled) >= 0);
  Assert.deepEqual([await P.Eve.Room("oldchat"), await P.Alice.Room("oldchat")], [Settled, Settled]);
  await Refused(P.Bob.Raw.Commit([Change("Chats/oldchat", [[["Live"], "AbCdEfGhIjKlMnOpQrSt"]])]));
  await Refused(P.Carol.Raw.Commit([Change("Chats/oldchat", [[["Live"], "AbCdEfGhIjKlMnOpQrSt"]])]));
  await Refused(P.Eve.Raw.Commit([Change("Chats/oldchat", [[["Live"], "AbCdEfGhIjKlMnOpQrSt"], [["Name"], "Mine"]])]));
});

const Rate = function (Uid, Kind, Data) {
  return Owner.Commit([Put("Users/" + Uid + "/Rates/" + Kind, Object.assign({ At: new Date(Date.now() - 600000), Minute: Model.Now, Minutes: 1, Day: Model.Now, Days: 1, For: "seed" }, Data))]);
};

const Bump = function (Uid, Kind, For, Fields) {
  const Extra = Fields || [];
  const Named = Extra.map(function (Pair) { return Pair[0][0]; });
  const Base = [[["At"], Model.Now], [["For"], For], [["Minutes"], Model.Increment(1)], [["Days"], Model.Increment(1)]].filter(function (Pair) { return Named.indexOf(Pair[0][0]) === -1; });
  return Change("Users/" + Uid + "/Rates/" + Kind, Base.concat(Extra));
};

Test("rate limits: every write is paced, the rate document only moves forward, and one bump pays for one document", async function () {
  const P = await Cast();
  const Chat = await P.Alice.Direct("bob");
  const Path = "Chats/" + Chat + "/Messages/";
  const Note = function (Id) { return Put(Path + Id, Model.Message("alice", "hi")); };
  const Tip = function (Id) { return Change("Chats/" + Chat, [[["Updated"], Model.Now], [["Last"], Id]]); };

  await Refused(P.Alice.Raw.Commit([Note("m1"), Tip("m1")]));
  await Refused(P.Alice.Raw.Commit([Note("m1"), Tip("m1"), Put("Users/alice/Rates/Send", { At: Model.Now, Minute: Model.Now, Minutes: 1, Day: Model.Now, Days: 1, For: Path + "other" })]));
  await Refused(P.Alice.Raw.Commit([Note("m1"), Tip("m1"), Put("Users/alice/Rates/Touch", { At: Model.Now, Minute: Model.Now, Minutes: 1, Day: Model.Now, Days: 1, For: Path + "m1" })]));
  await Refused(P.Alice.Raw.Commit([Note("m1"), Tip("m1"), Put("Users/alice/Rates/Send", { At: Model.Now, Minute: Model.Now, Minutes: 0, Day: Model.Now, Days: 1, For: Path + "m1" })]));
  await Refused(P.Alice.Raw.Commit([Note("m1"), Tip("m1"), Put("Users/alice/Rates/Nope", { At: Model.Now, Minute: Model.Now, Minutes: 1, Day: Model.Now, Days: 1, For: Path + "m1" })]));
  await P.Alice.Raw.Commit([Note("m1"), Tip("m1"), Put("Users/alice/Rates/Send", { At: Model.Now, Minute: Model.Now, Minutes: 1, Day: Model.Now, Days: 1, For: Path + "m1" })]);

  await Refused(P.Alice.Raw.Commit([Note("m2"), Tip("m2"), Bump("alice", "Send", Path + "m2")]));
  await new Promise(function (Done) { setTimeout(Done, 260); });
  await Refused(P.Alice.Raw.Commit([Note("m2"), Note("m3"), Tip("m3"), Bump("alice", "Send", Path + "m3")]));
  await Refused(P.Alice.Raw.Commit([Note("m2"), Tip("m2"), Change("Users/alice/Rates/Send", [[["At"], Model.Now], [["For"], Path + "m2"], [["Minutes"], 1], [["Days"], Model.Increment(1)]])]));
  await Refused(P.Alice.Raw.Commit([Note("m2"), Tip("m2"), Change("Users/alice/Rates/Send", [[["At"], Model.Now], [["For"], Path + "m2"], [["Minutes"], Model.Increment(1)], [["Days"], 1], [["Day"], Model.Now]])]));
  await Refused(P.Alice.Raw.Commit([Note("m2"), Tip("m2"), Change("Users/alice/Rates/Send", [[["At"], Model.Now], [["For"], Path + "m2"], [["Minutes"], Model.Increment(2)], [["Days"], Model.Increment(1)]])]));
  await P.Alice.Raw.Commit([Note("m2"), Tip("m2"), Bump("alice", "Send", Path + "m2")]);

  await Refused(P.Alice.Raw.Commit([Drop("Users/alice/Rates/Send")]));
  await Refused(P.Bob.Raw.Get("Users/alice/Rates/Send"));
  await Refused(P.Bob.Raw.Commit([Bump("alice", "Send", "x")]));
  const Mine = await P.Alice.Raw.Get("Users/alice/Rates/Send");
  Assert.equal(Mine.Data.Minutes, 2);
  Assert.equal(Mine.Data.Days, 2);
});

Test("rate limits: the per-minute and per-day caps hold, windows reset only once they have passed, and the client says Slow Down", async function () {
  const P = await Cast();
  const Limit = Model.Rates.Profile;
  const Own = function (Fields) { return [Change("Users/alice", [[["Bio"], "b" + Math.random()]]), Bump("alice", "Profile", "Users/alice", Fields)]; };

  await Rate("alice", "Profile", { Minutes: Limit[1] });
  await Refused(P.Alice.Raw.Commit(Own()));
  await Refused(P.Alice.Raw.Commit(Own([[["Minute"], Model.Now], [["Minutes"], 1]])));
  const Slowed = Cloud.Create(Driver("alice"));
  await Assert.rejects(Slowed.Reprofile("Alice", "too fast", null), function (Problem) { return Problem.Code === "Slow"; });

  await Rate("alice", "Profile", { Minutes: Limit[1], Minute: new Date(Date.now() - 61000) });
  await P.Alice.Raw.Commit(Own([[["Minute"], Model.Now], [["Minutes"], 1]]));
  await new Promise(function (Done) { setTimeout(Done, Limit[0] + 50); });
  await P.Alice.Raw.Commit(Own());

  await Rate("alice", "Profile", { Days: Limit[2], Minute: new Date(Date.now() - 61000) });
  await Refused(P.Alice.Raw.Commit(Own([[["Minute"], Model.Now], [["Minutes"], 1]])));
  await Refused(P.Alice.Raw.Commit(Own([[["Minute"], Model.Now], [["Minutes"], 1], [["Day"], Model.Now], [["Days"], 1]])));
  await Rate("alice", "Profile", { Days: Limit[2], Day: new Date(Date.now() - 86401000) });
  await P.Alice.Raw.Commit(Own([[["Day"], Model.Now], [["Days"], 1]]));

  await Rate("alice", "Profile", { Minute: new Date(Date.now() - 120000), Minutes: 3 });
  const Fresh = Cloud.Create(Driver("alice"));
  await Fresh.Reprofile("Alice", "after a while", null);
  Assert.equal((await P.Alice.Person("alice")).Bio, "after a while");
});

Test("rate limits: the client waits out the gap on its own, recovers from a wrong guess, and keeps kinds apart", async function () {
  const P = await Cast();
  const Chat = await P.Alice.Direct("bob");
  const Place = P.Alice.Places.Chat(Chat);
  const Start = Date.now();
  await Promise.all([P.Alice.Send(Place, "one"), P.Alice.Send(Place, "two"), P.Alice.Send(Place, "three")]);
  Assert.ok(Date.now() - Start >= 2 * Model.Rates.Send[0]);
  Assert.deepEqual((await P.Bob.Messages(Place)).map(function (Row) { return Row.Data.Text; }).sort(), ["one", "three", "two"]);

  await Rate("alice", "Send", { Minute: new Date(Date.now() + 5000), Minutes: 1 });
  const Skewed = Cloud.Create(Driver("alice"));
  await Skewed.Send(Place, "after a reset was refused");
  await P.Alice.Edit(Place.Messages + "/" + (await P.Bob.Messages(Place))[0].Id, "edited fast");

  await Refused(P.Carol.Send(Place, "not a member"));
});

Test("handles cannot be hoarded: changing your handle must free the old one", async function () {
  const P = await Cast();
  await Refused(P.Alice.Do("Profile", "Users/alice", [Change("Users/alice", [[["Handle"], "alice2"]]), Put("Handles/alice2", { Uid: "alice" })]));
  await P.Alice.Rehandle("alice2");
  Assert.equal(await P.Bob.Find("alice"), null);
  Assert.equal(await P.Bob.Find("alice2"), "alice");
  Assert.equal(await P.Bob.Find(""), null);
  Assert.equal(await P.Bob.Find("../Users"), null);
});

Test("gaps closed: list queries are capped, agreeing to the terms is paced, and a Sup picture or a joined mark cannot be rewritten on its own", async function () {
  const P = await Cast();
  await Refused(P.Alice.Raw.Query("Presence", { Limit: 1000 }));
  await Refused(P.Alice.Raw.Query("Presence", {}));
  await P.Alice.Raw.Query("Presence", { Limit: 100 });
  await Refused(P.Alice.Raw.Commit([Put("Users/alice/Terms/26.12.9", { Version: "26.12.9", At: Model.Now })]));
  await P.Alice.Agree("26.12.9");
  Assert.equal((await P.Alice.Agreed("26.12.9")).Version, "26.12.9");

  const Chat = await P.Alice.Direct("bob");
  const Image = Picture(4);
  const Id = await P.Alice.Snap(Chat, Image, "");
  const Door = "Chats/" + Chat + "/Sups/" + Id;
  await P.Alice.Raw.Commit([Drop(Door + "/Body/Image")]);
  await Refused(P.Alice.Raw.Commit([Put(Door + "/Body/Image", { Image: Image })]));

  const Server = await P.Alice.Found("Hall", true, "");
  await Refused(P.Alice.Raw.Commit([Put("Users/alice/Joined/" + Server, { At: Model.Now })]));
  await Refused(P.Alice.Raw.Commit([Drop("Users/alice/Joined/" + Server), Put("Users/alice/Joined/" + Server, { At: Model.Now })]));
});

Test("calls: members ring, everyone in the chat sees their own rings, only valid state changes, and never in Team Sup", async function () {
  const P = await Cast();
  const Chat = await P.Alice.Direct("bob");
  const Call = await P.Alice.Ring(Chat);
  const Path = "Chats/" + Chat + "/Calls/" + Call;
  const Rings = function (Who) { return new Promise(function (Done, Fail) { const Stop = Who.Rings(function (Rows) { Stop(); Done(Rows); }, Fail); }); };
  const Bob = await Rings(P.Bob);
  Assert.equal(Bob.length, 1);
  Assert.equal(Bob[0].Chat, Chat);
  Assert.equal(Bob[0].Id, Call);
  Assert.equal(Bob[0].Data.Caller, "alice");
  Assert.equal((await Rings(P.Carol)).length, 0);
  await Refused(P.Carol.Raw.Query("Calls", { Group: true, Where: [["Members", "array-contains", "bob"]], Limit: 10 }));
  await Refused(P.Bob.Raw.Query("Calls", { Group: true, Where: [["Members", "array-contains", "bob"]] }));
  await Refused(P.Carol.Ring(Chat));
  await Assert.rejects(P.Alice.Ring("Team"));
  await Refused(P.Alice.Do("Call", "Chats/Team/Calls/x", [Put("Chats/Team/Calls/x", Model.Call("alice", ["alice", "bob"]))]));
  const Fake = "Chats/" + Chat + "/Calls/fake";
  await Refused(P.Alice.Do("Call", Fake, [Put(Fake, Model.Call("alice", ["alice", "bob", "carol"]))]));
  await Refused(P.Alice.Do("Call", Fake, [Put(Fake, Object.assign(Model.Call("alice", ["alice", "bob"]), { Caller: "bob" }))]));
  await Refused(P.Alice.Do("Call", Fake, [Put(Fake, Object.assign(Model.Call("alice", ["alice", "bob"]), { State: "On" }))]));
  await Refused(P.Carol.Hang(Chat, Call));
  await Refused(P.Bob.Do("Touch", Path, [Change(Path, [[["Caller"], "bob"]])]));
  await P.Bob.Answer(Chat, Call);
  Assert.equal((await Rings(P.Bob)).length, 0);
  const Live = await new Promise(function (Done) { const Stop = P.Bob.Calls(Chat, function (Rows) { Stop(); Done(Rows); }); });
  Assert.equal(Live.length, 1);
  Assert.equal(Live[0].Data.State, "On");
  await Refused(P.Bob.Answer(Chat, Call));
  await P.Alice.Hang(Chat, Call);
  Assert.equal((await P.Bob.Raw.Get(Path)).Data.State, "Over");
  await Refused(P.Bob.Hang(Chat, Call));
  await Refused(P.Alice.Raw.Commit([{ Kind: "Delete", Path: Path }]));
  await P.Bob.Block("alice");
  await Refused(P.Alice.Ring(Chat));
});
