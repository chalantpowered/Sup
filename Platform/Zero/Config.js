const Config = {
  Product: "Zero",
  Repo: "chalantpowered/Zero",
  Branch: "main",
  Manifest: "Latest.json",
  Sources: [
    { Name: "Raw", Template: "https://raw.githubusercontent.com/{Repo}/{Ref}/{Path}", Bust: true },
    { Name: "Fastly", Template: "https://fastly.jsdelivr.net/gh/{Repo}@{Ref}/{Path}", Bust: false },
    { Name: "Jsdelivr", Template: "https://cdn.jsdelivr.net/gh/{Repo}@{Ref}/{Path}", Bust: false }
  ],
  PublicKey: { kty: "EC", crv: "P-256", x: "-wXAlFnnuXF_YKKXKi1WGt8pxtJNj1Art3GmD7JgW0E", y: "1lVjhdsEF75zTkuEh8kaiMT64auIYAKN4DNPtS2ouOw" },
  Rounds: 3,
  Backoff: 800,
  ManifestTimeout: 6000,
  ConnectTimeout: 10000,
  StallTimeout: 15000,
  MaxSize: 536870912,
  Database: "ZeroLauncher",
  Store: "Builds",
  Key: "Current",
  LogKey: "ZeroLog",
  LogLines: 300,
  HandoffKey: "ZeroHandoff",
  WriteChunk: 4194304,
  Phases: {
    Check: [0, 0.04],
    Download: [0.04, 0.92],
    Verify: [0.92, 0.96],
    Save: [0.96, 0.99]
  }
};

if (typeof module !== "undefined") module.exports = Config;
