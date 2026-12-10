const Config = {
  Motion: {
    Blank: 500,
    Appear: 600,
    Fade: 520,
    Dim: 520,
    Ramp: 200,
    Hold: 1000,
    Linger: 1800,
    Tail: 1000,
    Dissolve: 700,
    Floor: 3000
  },
  Intro: {
    Key: "SupOpening",
    Wait: 4000,
    Grace: 1500
  },
  Product: "Sup",
  Shipped: "26.12.7",
  Source: {
    Repo: "chalantpowered/Sup",
    Branch: "main",
    Manifest: "Latest.json",
    Hosts: [
      { Name: "Raw", Template: "https://raw.githubusercontent.com/{Repo}/{Ref}/{Path}", Bust: true },
      { Name: "Fastly", Template: "https://fastly.jsdelivr.net/gh/{Repo}@{Ref}/{Path}", Bust: false },
      { Name: "Jsdelivr", Template: "https://cdn.jsdelivr.net/gh/{Repo}@{Ref}/{Path}", Bust: false }
    ],
    Key: [{ kty: "EC", crv: "P-256", x: "8ONUVb9cQtu1CJGdTLZcFc_hUWzk1hO7zXjxB5wWTbE", y: "UUMLSaRevuLcz5jFfGTvgBWIiMsjO0jpTCOHFFBU4_0" }, { kty: "EC", crv: "P-256", x: "-wXAlFnnuXF_YKKXKi1WGt8pxtJNj1Art3GmD7JgW0E", y: "1lVjhdsEF75zTkuEh8kaiMT64auIYAKN4DNPtS2ouOw" }]
  },
  Net: {
    Rounds: 3,
    Backoff: 800,
    Check: 6000,
    Connect: 10000,
    Stall: 15000,
    Asset: 10000,
    Reel: 60000,
    Watchdog: 60000,
    Limit: 536870912
  },
  Phases: {
    Check: [0, 0.04],
    Download: [0.04, 0.92],
    Verify: [0.92, 0.96],
    Save: [0.96, 0.99]
  },
  Store: {
    Database: "SupLauncher",
    Table: "Builds",
    Build: "Current",
    Brand: "Brand"
  },
  Page: {
    Handoff: "SupHandoff",
    Chunk: 4194304
  },
  Errors: {
    Log: "SupErrors",
    Table: "SupErrorCodes",
    Keep: 50,
    Codes: {
      E1: "No network, and nothing is saved on this device yet.",
      E2: "The release is not published: every source answered 404.",
      E3: "The sources refused the request: blocked or rate-limited (403 or 429).",
      E4: "The sources did not answer: timeouts, server errors or a network problem.",
      E5: "A release manifest failed its signature check, so it was not trusted and nothing was opened.",
      E6: "The release manifest is malformed or belongs to another product.",
      E7: "The download was damaged: it did not match its signed checksum, so it was thrown away.",
      E8: "No source delivered the release file.",
      E9: "The saved copy on this device is damaged, and nothing newer could be fetched.",
      E10: "This browser is missing something the launcher needs. The log entry lists what.",
      E11: "Unexpected launcher error. The log entry has the detail.",
      E12: "The release downloaded and verified, but could not be opened.",
      E13: "The launcher stopped making progress and gave up waiting."
    }
  }
};

if (typeof module !== "undefined") module.exports = Config;
