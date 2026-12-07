const Realtime = (function () {
  const Create = function (Options) {
    const Kit = Options.Kit;
    const Db = Options.Db;
    const At = function (Path) { return Kit.ref(Db, Path) };

    return {
      Set: function (Path, Value) { return Kit.set(At(Path), Value) },
      Mark: function (Path, Value, Pace) {
        const Changes = {};
        Changes[Path] = Value;
        Changes[Pace] = Kit.serverTimestamp();
        return Kit.update(Kit.ref(Db), Changes);
      },
      Remove: function (Path) { return Kit.remove(At(Path)) },
      Leave: function (Path) { return Kit.onDisconnect(At(Path)).remove() },
      Watch: function (Path, Handler) {
        const Place = At(Path);
        const Offs = [
          Kit.onChildAdded(Place, function (Snapshot) { Handler(Snapshot.key, Snapshot.val()) }),
          Kit.onChildChanged(Place, function (Snapshot) { Handler(Snapshot.key, Snapshot.val()) }),
          Kit.onChildRemoved(Place, function (Snapshot) { Handler(Snapshot.key, null) })
        ];
        return function () { Offs.forEach(function (Off) { Off() }) };
      },
      Offline: function () { Kit.goOffline(Db) },
      Online: function () { Kit.goOnline(Db) }
    };
  };

  return { Create: Create };
})();

if (typeof module !== "undefined") module.exports = Realtime;
