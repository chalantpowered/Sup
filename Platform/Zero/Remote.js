const Remote = (function () {
  const Decode = function (Text) {
    const Binary = atob(Text);
    const Bytes = new Uint8Array(Binary.length);
    for (let Index = 0; Index < Binary.length; Index++) Bytes[Index] = Binary.charCodeAt(Index);
    return Bytes;
  };

  const Open = async function (Setup, Env, Text) {
    const Envelope = JSON.parse(Text);
    if (typeof Envelope.Manifest !== "string" || typeof Envelope.Signature !== "string") throw new Error("Malformed");
    let Good = false;
    for (const Public of [].concat(Setup.Source.Key)) {
      const Key = await Env.Subtle.importKey("jwk", Public, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      if (await Env.Subtle.verify({ name: "ECDSA", hash: "SHA-256" }, Key, Decode(Envelope.Signature), new TextEncoder().encode(Envelope.Manifest))) {
        Good = true;
        break;
      }
    }
    if (!Good) throw new Error("Signature");
    const Manifest = JSON.parse(Envelope.Manifest);
    const Config = Manifest.Firebase;
    if (Manifest.Product !== Setup.Product || !Number.isInteger(Manifest.Serial) || !Config) throw new Error("Format");
    ["apiKey", "authDomain", "projectId", "appId"].forEach(function (Name) {
      if (typeof Config[Name] !== "string" || !Config[Name]) throw new Error("Format");
    });
    return { Text: Text, Firebase: Config, Project: Config.projectId, Serial: Manifest.Serial, Name: Manifest.Name || null };
  };

  const Saved = async function (Setup, Env) {
    try {
      const Text = Env.Storage.getItem(Setup.Saved);
      return Text ? await Open(Setup, Env, Text) : null;
    } catch (Problem) {
      return null;
    }
  };

  const Fetched = function (Setup, Env) {
    const Source = Setup.Source;
    const Attempts = Source.Hosts.map(function (Template, Index) {
      const Base = Template.replace("{Repo}", Source.Repo).replace("{Ref}", Source.Branch).replace("{Path}", Source.Path);
      const Url = Index === 0 ? Base + "?t=" + Date.now() : Base;
      return Env.Fetch(Url).then(function (Response) {
        if (!Response.ok) throw new Error("HTTP " + Response.status);
        return Response.text();
      }).then(function (Text) {
        return Open(Setup, Env, Text);
      });
    });
    return new Promise(function (Done) {
      let Left = Attempts.length;
      const Timer = setTimeout(function () { Done(null); }, Setup.Wait);
      Attempts.forEach(function (Attempt) {
        Attempt.then(function (Found) {
          clearTimeout(Timer);
          Done(Found);
        }, function () {
          Left--;
          if (!Left) {
            clearTimeout(Timer);
            Done(null);
          }
        });
      });
    });
  };

  const Pick = async function (Setup, Env) {
    const Old = await Saved(Setup, Env);
    const New = await Fetched(Setup, Env);
    let Best = null;
    let From = "Built-in";
    if (Old) {
      Best = Old;
      From = "Saved";
    }
    if (New && (!Old || New.Serial >= Old.Serial)) {
      Best = New;
      From = "Remote";
      try {
        Env.Storage.setItem(Setup.Saved, New.Text);
      } catch (Problem) {}
    }
    if (!Best) return { Firebase: Setup.Firebase, Project: Setup.Firebase.projectId, Serial: 0, From: From, Name: null };
    return { Firebase: Best.Firebase, Project: Best.Project, Serial: Best.Serial, From: From, Name: Best.Name };
  };

  return { Pick: Pick };
})();

if (typeof module !== "undefined") module.exports = Remote;
