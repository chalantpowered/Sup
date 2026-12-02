const Intro = (function () {
  const Rows = [
    "M872,819 C845,763 719,778 673,868 C636,942 681,979 739,1018 C815,1070 845,1135 797,1236 C751,1327 629,1376 565,1337",
    "M952,1050 C964,1028 977,1013 986,1011 L956,1170 C939,1259 972,1284 1031,1272 C1095,1260 1158,1202 1174,1117 M1202,969 L1150,1244",
    "M1359,938 L1226,1637",
    "M1345,1012 C1385,954 1449,916 1508,904 C1596,887 1622,948 1598,1024 C1570,1122 1472,1192 1384,1203 C1346,1209 1323,1205 1310,1198",
    "M535,1593 C926,1507 1346,1415 1658,1344 C1785,1315 1859,1330 1865,1411"
  ];
  const Far = 3000;
  const Center = [1215, 1225];
  const Shots = [
    { A: -0.5, B: 2.125, From: [820, 860, 560, -50, 22, -6], To: [800, 900, 515, -22, 13, -3] },
    { A: 2.125, B: 4.75, From: [1070, 1150, 600, 40, -18, 5], To: [1076, 1144, 578, 28, -14, 4] },
    { A: 4.75, B: 7.375, From: [1300, 1420, 640, -20, 38, 4], To: [1270, 1400, 600, 4, 26, 2] },
    { A: 7.375, B: 10.0, From: [Center[0], Center[1], Far * 0.76, 0, 0, 0], To: [Center[0], Center[1], Far, 0, 0, 0], Reveal: true }
  ];
  const Length = 10;
  const Lead = 0.5;
  const Layers = 36;
  const Gap = 3.5;
  const Width = 110;
  const Face = "#25D366";
  const Side = "#12703a";

  const Clamp = function (Value, Low, High) {
    return Math.min(High, Math.max(Low, Value));
  };

  const Glide = function (Unit) {
    return Unit * Unit * (3 - 2 * Unit);
  };

  const Lerp = function (From, To, Unit) {
    return From + (To - From) * Unit;
  };

  const Camera = function (Time) {
    let Shot = Shots[0];
    for (const Item of Shots) if (Time >= Item.A) Shot = Item;
    const Raw = Clamp((Time - Shot.A) / (Shot.B - Shot.A), 0, 1);
    const Unit = Shot.Reveal ? 1 - Math.pow(1 - Raw, 2) : Lerp(Raw, Glide(Raw), 0.35);
    const From = Shot.From;
    const To = Shot.To;
    const Rad = Math.PI / 180;
    return {
      Fx: Lerp(From[0], To[0], Unit),
      Fy: Lerp(From[1], To[1], Unit),
      Dist: Math.exp(Lerp(Math.log(From[2]), Math.log(To[2]), Unit)),
      Yaw: Lerp(From[3], To[3], Unit) * Rad,
      Pitch: Lerp(From[4], To[4], Unit) * Rad,
      Roll: Lerp(From[5], To[5], Unit) * Rad
    };
  };

  const Run = function (Parts) {
    const Stage = Parts.Stage;
    const Ctx = Stage.getContext("2d");
    const Paths = Rows.map(function (Row) { return new Path2D(Row); });
    let Wide = 0;
    let High = 0;
    let Ratio = 1;
    let Began = performance.now();

    const Resize = function () {
      Ratio = window.devicePixelRatio || 1;
      Wide = window.innerWidth;
      High = window.innerHeight;
      Stage.width = Math.round(Wide * Ratio);
      Stage.height = Math.round(High * Ratio);
    };

    const Project = function (X, Y, Z, Cam, Focal) {
      let Vx = X - Cam.Fx;
      let Vy = Y - Cam.Fy;
      let Vz = Z;
      const Cr = Math.cos(Cam.Roll);
      const Sr = Math.sin(Cam.Roll);
      [Vx, Vy] = [Vx * Cr - Vy * Sr, Vx * Sr + Vy * Cr];
      const Cp = Math.cos(Cam.Pitch);
      const Sp = Math.sin(Cam.Pitch);
      [Vy, Vz] = [Vy * Cp - Vz * Sp, Vy * Sp + Vz * Cp];
      const Cy = Math.cos(Cam.Yaw);
      const Sy = Math.sin(Cam.Yaw);
      [Vx, Vz] = [Vx * Cy + Vz * Sy, -Vx * Sy + Vz * Cy];
      const Depth = Cam.Dist - Vz;
      return [Wide / 2 + Focal * Vx / Depth, High / 2 + Focal * Vy / Depth];
    };

    const Place = function (Z, Cam, Focal) {
      const Step = 10;
      const Origin = Project(Cam.Fx, Cam.Fy, Z, Cam, Focal);
      const AlongX = Project(Cam.Fx + Step, Cam.Fy, Z, Cam, Focal);
      const AlongY = Project(Cam.Fx, Cam.Fy + Step, Z, Cam, Focal);
      const A = (AlongX[0] - Origin[0]) / Step;
      const B = (AlongX[1] - Origin[1]) / Step;
      const C = (AlongY[0] - Origin[0]) / Step;
      const D = (AlongY[1] - Origin[1]) / Step;
      Ctx.setTransform(A * Ratio, B * Ratio, C * Ratio, D * Ratio, (Origin[0] - A * Cam.Fx - C * Cam.Fy) * Ratio, (Origin[1] - B * Cam.Fx - D * Cam.Fy) * Ratio);
    };

    const Strokes = function (Style) {
      Ctx.strokeStyle = Style;
      for (const Path of Paths) Ctx.stroke(Path);
    };

    const Draw = function (Elapsed) {
      const Cam = Camera(Elapsed - Lead);
      const Focal = Math.min(0.72 * Wide / 1450, 0.62 * High / 960) * Far;
      Ctx.setTransform(1, 0, 0, 1, 0, 0);
      Ctx.fillStyle = "#000";
      Ctx.fillRect(0, 0, Stage.width, Stage.height);
      Ctx.lineWidth = Width;
      Ctx.lineCap = "round";
      Ctx.lineJoin = "round";
      for (let Layer = Layers; Layer >= 1; Layer--) {
        Place(-Layer * Gap, Cam, Focal);
        Strokes(Side);
      }
      Place(0, Cam, Focal);
      Strokes(Face);
      if (Elapsed < Lead) {
        Ctx.setTransform(1, 0, 0, 1, 0, 0);
        Ctx.fillStyle = "rgba(0,0,0," + (1 - Elapsed / Lead) + ")";
        Ctx.fillRect(0, 0, Stage.width, Stage.height);
      }
    };

    const Now = function () {
      return Math.min(Length + Lead, (performance.now() - Began) / 1000);
    };

    return new Promise(function (Resolve) {
      const Redraw = function () {
        Resize();
        Draw(Now());
      };
      const Tick = function () {
        const Time = Now();
        Draw(Time);
        if (Time < Length + Lead) requestAnimationFrame(Tick);
        else {
          window.removeEventListener("resize", Redraw);
          Resolve();
        }
      };
      window.addEventListener("resize", Redraw);
      Resize();
      Draw(0);
      Began = performance.now();
      requestAnimationFrame(Tick);
    });
  };

  const Clip = function (Parts) {
    return new Promise(function (Resolve) {
      const Video = document.createElement("video");
      const Url = URL.createObjectURL(new Blob([Parts.Bytes], { type: Parts.Kind }));
      Video.playsInline = true;
      Video.preload = "auto";
      Video.style.cssText = "position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#000;opacity:0;transition:opacity 400ms ease;z-index:3";
      Video.src = Url;
      document.body.appendChild(Video);
      let Guard = 0;
      const Over = function () {
        clearTimeout(Guard);
        Video.remove();
        URL.revokeObjectURL(Url);
        Resolve();
      };
      Guard = setTimeout(Over, Config.Intro.Wait);
      Video.addEventListener("ended", Over);
      Video.addEventListener("error", Over);
      Video.addEventListener("playing", function () {
        clearTimeout(Guard);
        Video.style.opacity = "1";
      });
      Video.play().catch(function () {
        Video.muted = true;
        return Video.play();
      }).catch(Over);
    });
  };

  return { Run: Run, Clip: Clip };
})();

if (typeof module !== "undefined") module.exports = Intro;
