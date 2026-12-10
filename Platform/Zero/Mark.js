const Mark = (function () {
  const Far = 3000;
  const Layers = 46;
  const Gap = 6;
  const Width = 70;
  const Face = "#25D366";
  const Side = "#12703a";
  const Shape = 3 / 2;
  const Cap = 2400;
  const Reach = 1900;

  const Wave = function (Halves, Seg, Amp, Start) {
    const Lift = Amp * 4 / 3;
    let Text = "M0,0";
    for (let Index = 0; Index < Halves; Index++) {
      const Dir = (Index + Start) % 2 ? 1 : -1;
      const X = Index * Seg;
      Text += " C" + (X + Seg * 0.3) + "," + Dir * Lift + " " + (X + Seg * 0.7) + "," + Dir * Lift + " " + (X + Seg) + ",0";
    }
    return Text;
  };

  const Letters = [
    "M872,819 C845,763 719,778 673,868 C636,942 681,979 739,1018 C815,1070 845,1135 797,1236 C751,1327 629,1376 565,1337",
    "M952,1050 C964,1028 977,1013 986,1011 L956,1170 C939,1259 972,1284 1031,1272 C1095,1260 1158,1202 1174,1117 M1202,969 L1150,1244",
    "M1359,938 L1226,1637",
    "M1345,1012 C1385,954 1449,916 1508,904 C1596,887 1622,948 1598,1024 C1570,1122 1472,1192 1384,1203 C1346,1209 1323,1205 1310,1198",
    "M535,1593 C926,1507 1346,1415 1658,1344 C1785,1315 1859,1330 1865,1411"
  ];

  const Kinds = {
    Top: { Rows: [Wave(6, 330, 150, 0)], Look: { Fx: 990, Fy: 0, Dist: 3000, Yaw: 38, Pitch: -16, Roll: 14 } },
    Low: { Rows: [Wave(6, 330, 150, 1)], Look: { Fx: 990, Fy: 0, Dist: 3000, Yaw: -38, Pitch: 18, Roll: -14 } },
    Logo: { Rows: Letters, Shape: 1.5, Reach: 1750, Width: 110, Layers: 44, Gap: 6, Look: { Fx: 1235, Fy: 1215, Dist: 3000, Yaw: -26, Pitch: 18, Roll: 0 } }
  };

  const Draw = function (Canvas, Wide, High, Ratio, Which) {
    if (typeof Path2D === "undefined" || !Canvas.getContext) return false;
    const Kind = Kinds[Which || "Low"];
    const Ctx = Canvas.getContext("2d");
    if (!Ctx || !Kind) return false;
    Canvas.width = Math.round(Wide * Ratio);
    Canvas.height = Math.round(High * Ratio);
    const Paths = Kind.Rows.map(function (Row) { return new Path2D(Row); });
    const Thick = Kind.Width || Width;
    const Deep = Kind.Layers || Layers;
    const Step2 = Kind.Gap || Gap;
    const Rad = Math.PI / 180;
    const Look = Kind.Look;
    const Cam = { Fx: Look.Fx, Fy: Look.Fy, Dist: Look.Dist, Yaw: Look.Yaw * Rad, Pitch: Look.Pitch * Rad, Roll: Look.Roll * Rad };
    const Focal = (Wide / (Kind.Reach || Reach)) * Far;

    const Project = function (X, Y, Z) {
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

    const Place = function (Z) {
      const Step = 10;
      const Origin = Project(Cam.Fx, Cam.Fy, Z);
      const AlongX = Project(Cam.Fx + Step, Cam.Fy, Z);
      const AlongY = Project(Cam.Fx, Cam.Fy + Step, Z);
      const A = (AlongX[0] - Origin[0]) / Step;
      const B = (AlongX[1] - Origin[1]) / Step;
      const C = (AlongY[0] - Origin[0]) / Step;
      const D = (AlongY[1] - Origin[1]) / Step;
      Ctx.setTransform(A * Ratio, B * Ratio, C * Ratio, D * Ratio, (Origin[0] - A * Cam.Fx - C * Cam.Fy) * Ratio, (Origin[1] - B * Cam.Fx - D * Cam.Fy) * Ratio);
    };

    Ctx.setTransform(1, 0, 0, 1, 0, 0);
    Ctx.clearRect(0, 0, Canvas.width, Canvas.height);
    Ctx.lineWidth = Thick;
    Ctx.lineCap = "round";
    Ctx.lineJoin = "round";
    Ctx.strokeStyle = Side;
    for (let Layer = Deep; Layer >= 1; Layer--) {
      Place(-Layer * Step2);
      Paths.forEach(function (Path) { Ctx.stroke(Path); });
    }
    Place(0);
    Ctx.strokeStyle = Face;
    Paths.forEach(function (Path) { Ctx.stroke(Path); });
    return true;
  };

  const Mount = function (Canvas, Win, Which) {
    const Paint = function () {
      const Wide = Canvas.clientWidth || 900;
      const Drawn = Draw(Canvas, Wide, Wide / ((Kinds[Which] && Kinds[Which].Shape) || Shape), Math.min((Win && Win.devicePixelRatio) || 1, Cap / Wide), Which);
      if (Drawn && String(Canvas.className).indexOf(" In") === -1) Canvas.className = Canvas.className + " In";
    };
    if (Win && Win.requestAnimationFrame) Win.requestAnimationFrame(Paint);
    else Paint();
    if (Win && Win.addEventListener) Win.addEventListener("resize", Paint);
    return function () {
      if (Win && Win.removeEventListener) Win.removeEventListener("resize", Paint);
    };
  };

  return { Draw: Draw, Mount: Mount, Wave: Wave };
})();

if (typeof module !== "undefined") module.exports = Mark;
