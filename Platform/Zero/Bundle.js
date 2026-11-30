const Fs = require("node:fs");
const Path = require("node:path");

const Bundle = function (Source, Output, Changes) {
  const Folder = Path.dirname(Source);
  const Page = Fs.readFileSync(Source, "utf8");
  const Built = Page.replace(/<script src="([A-Za-z]+\.js)"><\/script>/g, function (Whole, Name) {
    let Code = Fs.readFileSync(Path.join(Folder, Name), "utf8");
    for (const [From, To] of Changes || []) Code = Code.split(From).join(To);
    if (Code.indexOf("</script") !== -1) throw new Error(Name + " contains a closing script tag");
    return "<script>\n" + Code + "</script>";
  });
  Fs.mkdirSync(Path.dirname(Output), { recursive: true });
  Fs.writeFileSync(Output, Built);
  return Built.length;
};

if (require.main === module) {
  const Root = Path.resolve(__dirname, "..", "..");
  const Size = Bundle(Path.join(__dirname, "Launcher.html"), Path.join(Root, "Platform", "Dist", "Launcher.html"));
  console.log("Platform/Dist/Launcher.html " + Size + " bytes");
}

module.exports = Bundle;
