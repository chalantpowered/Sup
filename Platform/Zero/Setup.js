const Setup = {
  Product: "Sup",
  Version: "26.12.4",
  Marker: "SupOpening",
  Home: "Chats",
  Calls: false,
  Wait: 3000,
  Minimum: { Wide: 320, High: 420 },
  Saved: "SupProject",
  Firebase: {
      "apiKey": "AIzaSyB5wqrN-O8gFOhLTol5T-fQliQWqXpAWj8",
      "authDomain": "unifiswitcheri.firebaseapp.com",
      "projectId": "unifiswitcheri",
      "appId": "1:566731937132:web:ce557f0fce344644080f49",
      "messagingSenderId": "566731937132"
  },
  Emulator: null,
  Source: {
    Repo: "chalantpowered/Sup",
    Branch: "main",
    Path: "Project.json",
    Hosts: [
      "https://raw.githubusercontent.com/{Repo}/{Ref}/{Path}",
      "https://fastly.jsdelivr.net/gh/{Repo}@{Ref}/{Path}",
      "https://cdn.jsdelivr.net/gh/{Repo}@{Ref}/{Path}"
    ],
    Key: [{ kty: "EC", crv: "P-256", x: "8ONUVb9cQtu1CJGdTLZcFc_hUWzk1hO7zXjxB5wWTbE", y: "UUMLSaRevuLcz5jFfGTvgBWIiMsjO0jpTCOHFFBU4_0" }, { kty: "EC", crv: "P-256", x: "-wXAlFnnuXF_YKKXKi1WGt8pxtJNj1Art3GmD7JgW0E", y: "1lVjhdsEF75zTkuEh8kaiMT64auIYAKN4DNPtS2ouOw" }]
  }
};

if (typeof module !== "undefined") module.exports = Setup;
