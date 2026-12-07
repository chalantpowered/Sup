const Link = (function () {
  const Release = "10.12.2";
  const Base = "https://www.gstatic.com/firebasejs/" + Release + "/";
  const Fallback = { apiKey: "demo-key", authDomain: "demo-sup.firebaseapp.com", projectId: "demo-sup" };

  const Start = async function (Setup) {
    const Core = await import(Base + "firebase-app.js");
    const Auth = await import(Base + "firebase-auth.js");
    const Store = await import(Base + "firebase-firestore.js");
    const Instance = Core.initializeApp(Setup.Firebase || Fallback);
    const Login = Auth.getAuth(Instance);
    const Db = Store.getFirestore(Instance);
    let Lane = null;
    if (Setup.Emulator) {
      const Host = Setup.Emulator.Host || "127.0.0.1";
      Auth.connectAuthEmulator(Login, "http://" + Host + ":" + Setup.Emulator.Auth, { disableWarnings: true });
      Store.connectFirestoreEmulator(Db, Host, Setup.Emulator.Firestore);
    }
    return {
      Watch: function (Callback) {
        return Auth.onAuthStateChanged(Login, function (User) { Callback(User ? { Uid: User.uid, Email: User.email } : null); });
      },
      SignIn: function (Email, Password) {
        return Auth.signInWithEmailAndPassword(Login, Email, Password);
      },
      SignUp: function (Email, Password) {
        return Auth.createUserWithEmailAndPassword(Login, Email, Password);
      },
      SignOut: function () {
        return Auth.signOut(Login);
      },
      Drop: function () {
        return Login.currentUser ? Auth.deleteUser(Login.currentUser) : Auth.signOut(Login);
      },
      Live: function () {
        if (!Lane) Lane = import(Base + "firebase-database.js").then(function (Kit) {
          const Url = (Setup.Firebase && Setup.Firebase.databaseURL) || undefined;
          const Rtdb = Kit.getDatabase(Instance, Url);
          if (Setup.Emulator && Setup.Emulator.Database) Kit.connectDatabaseEmulator(Rtdb, Setup.Emulator.Host || "127.0.0.1", Setup.Emulator.Database);
          return Realtime.Create({ Kit: Kit, Db: Rtdb });
        }, function (Problem) {
          Lane = null;
          throw Problem;
        });
        return Lane;
      },
      Driver: function (Uid) {
        return Web.Create({ Uid: Uid, Kit: Store, Db: Db });
      }
    };
  };

  return { Start: Start };
})();

if (typeof module !== "undefined") module.exports = Link;
