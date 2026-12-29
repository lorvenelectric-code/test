(function () {
  var VOLT = "#E4C36A";
  var reduce = false;
  try {
    reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (err) {}

  function n(value) {
    return Math.round(value * 10) / 10;
  }

  function wheel(cx, cy, r) {
    var spin = reduce
      ? ""
      : '<animateTransform attributeName="transform" type="rotate" from="0 ' +
        cx +
        " " +
        cy +
        '" to="360 ' +
        cx +
        " " +
        cy +
        '" dur="2.8s" repeatCount="indefinite"/>';
    var spokes = "";
    for (var i = 0; i < 3; i += 1) {
      var a = ((i * 60) * Math.PI) / 180;
      var x2 = cx + Math.cos(a) * (r - 18);
      var y2 = cy + Math.sin(a) * (r - 18);
      var x1 = cx - Math.cos(a) * (r - 18);
      var y1 = cy - Math.sin(a) * (r - 18);
      spokes +=
        '<line x1="' +
        n(x1) +
        '" y1="' +
        n(y1) +
        '" x2="' +
        n(x2) +
        '" y2="' +
        n(y2) +
        '" stroke="#F3EEE4" stroke-width="6" stroke-linecap="round"/>';
    }
    return (
      "<g>" +
      spin +
      '<circle cx="' +
      cx +
      '" cy="' +
      cy +
      '" r="' +
      r +
      '" fill="#12141a"/>' +
      '<circle cx="' +
      cx +
      '" cy="' +
      cy +
      '" r="' +
      (r - 14) +
      '" fill="#1c1f27"/>' +
      '<circle cx="' +
      cx +
      '" cy="' +
      cy +
      '" r="' +
      (r - 16) +
      '" fill="none" stroke="#F3EEE4" stroke-width="3"/>' +
      spokes +
      '<circle cx="' +
      cx +
      '" cy="' +
      cy +
      '" r="11" fill="' +
      VOLT +
      '"/>' +
      "</g>"
    );
  }

  function fender(cx, cy, r, color) {
    var y = cy - r * 0.08;
    var x1 = cx - r;
    var x2 = cx + r;
    var rad = r * 1.12;
    var d =
      "M " +
      n(x1) +
      " " +
      n(y) +
      " A " +
      n(rad) +
      " " +
      n(rad) +
      " 0 0 1 " +
      n(x2) +
      " " +
      n(y);
    return (
      '<path d="' +
      d +
      '" fill="none" stroke="' +
      color +
      '" stroke-width="22" stroke-linecap="round"/>'
    );
  }

  function render(o) {
    var html = "";
    html +=
      '<ellipse cx="500" cy="500" rx="250" ry="14" fill="rgba(0,0,0,.28)"/>';
    html += wheel(o.fx, o.fy, o.fr);
    html += wheel(o.rx, o.ry, o.rr);
    html += fender(o.fx, o.fy, o.fr, o.arch || o.body);
    html += fender(o.rx, o.ry, o.rr, o.arch || o.body);
    if (o.box) {
      var x = o.box[0];
      var y = o.box[1];
      var w = o.box[2];
      var h = o.box[3];
      html +=
        '<rect x="' +
        x +
        '" y="' +
        y +
        '" width="' +
        w +
        '" height="' +
        h +
        '" rx="16" fill="' +
        VOLT +
        '" stroke="#17191d" stroke-width="3"/>';
      html +=
        '<path d="M ' +
        (x + 18) +
        " " +
        (y + 18) +
        " L " +
        (x + w - 18) +
        " " +
        (y + h - 18) +
        " M " +
        (x + w - 18) +
        " " +
        (y + 18) +
        " L " +
        (x + 18) +
        " " +
        (y + h - 18) +
        '" fill="none" stroke="#17191d" stroke-width="4"/>';
    }
    if (o.hump) {
      html +=
        '<rect x="' +
        o.hump[0] +
        '" y="' +
        o.hump[1] +
        '" width="' +
        o.hump[2] +
        '" height="' +
        o.hump[3] +
        '" rx="18" fill="' +
        o.body +
        '"/>';
    }
    html +=
      '<rect x="' +
      o.deck[0] +
      '" y="' +
      o.deck[1] +
      '" width="' +
      o.deck[2] +
      '" height="' +
      o.deck[3] +
      '" rx="16" fill="' +
      o.body +
      '" stroke="' +
      o.edge +
      '" stroke-width="2"/>';
    html +=
      '<rect x="' +
      o.seat[0] +
      '" y="' +
      o.seat[1] +
      '" width="' +
      o.seat[2] +
      '" height="' +
      o.seat[3] +
      '" rx="24" fill="' +
      o.seatFill +
      '"/>';
    var s = o.shield;
    var scx = s.x + s.w / 2;
    var scy = s.y + s.h / 2;
    html +=
      '<rect x="' +
      s.x +
      '" y="' +
      s.y +
      '" width="' +
      s.w +
      '" height="' +
      s.h +
      '" rx="' +
      (s.rx || 36) +
      '" fill="' +
      o.panel +
      '" stroke="' +
      o.edge +
      '" stroke-width="2" transform="rotate(' +
      s.rot +
      " " +
      scx +
      " " +
      scy +
      ')"/>';
    if (o.stripe) {
      html +=
        '<rect x="' +
        o.stripe[0] +
        '" y="' +
        o.stripe[1] +
        '" width="' +
        o.stripe[2] +
        '" height="' +
        o.stripe[3] +
        '" rx="4" fill="' +
        VOLT +
        '"/>';
    }
    if (o.spoiler) {
      html +=
        '<path d="M ' +
        o.spoiler[0] +
        " " +
        o.spoiler[1] +
        ' l 86 -30 l 10 16 l -78 26 z" fill="' +
        o.panel +
        '" stroke="' +
        o.edge +
        '" stroke-width="2" stroke-linejoin="round"/>';
    }
    var b = o.bars;
    html +=
      '<line x1="' +
      b.x +
      '" y1="' +
      (b.y + 86) +
      '" x2="' +
      (b.x - 4) +
      '" y2="' +
      b.y +
      '" stroke="' +
      o.line +
      '" stroke-width="12" stroke-linecap="round"/>';
    html +=
      '<line x1="' +
      (b.x - 52) +
      '" y1="' +
      (b.y - 6) +
      '" x2="' +
      (b.x + 34) +
      '" y2="' +
      (b.y + 16) +
      '" stroke="' +
      o.line +
      '" stroke-width="9" stroke-linecap="round"/>';
    html +=
      '<circle cx="' +
      (b.x - 54) +
      '" cy="' +
      (b.y - 8) +
      '" r="7" fill="' +
      o.line +
      '"/>';
    if (o.lamp) {
      var lamp = o.dark ? VOLT : "#FFF6D2";
      html +=
        '<circle cx="' +
        o.lamp[0] +
        '" cy="' +
        o.lamp[1] +
        '" r="28" fill="' +
        lamp +
        '" opacity=".18"/>';
      html +=
        '<circle cx="' +
        o.lamp[0] +
        '" cy="' +
        o.lamp[1] +
        '" r="16" fill="' +
        lamp +
        '"/>';
    }
    if (o.tail) {
      html +=
        '<rect x="' +
        o.tail[0] +
        '" y="' +
        o.tail[1] +
        '" width="14" height="26" rx="4" fill="#ff5a2a"/>';
    }
    if (o.bolt) {
      html +=
        '<path d="M ' +
        o.bolt[0] +
        " " +
        o.bolt[1] +
        ' l 8 13 h -7 l 7 15 l 11 -17 h -7 z" fill="' +
        VOLT +
        '"/>';
    }
    return (
      '<svg class="scooter-svg" viewBox="0 0 1000 580" role="img" aria-label="' +
      o.alt +
      '">' +
      html +
      "</svg>"
    );
  }

  var catalog = {
    familia: {
      alt: "Illustrated concept of the Lorven Familia scooter",
      fx: 250,
      fy: 418,
      fr: 72,
      rx: 740,
      ry: 418,
      rr: 72,
      body: "#F3EEE4",
      panel: "#E4DCCE",
      seatFill: "#17191d",
      line: "#17191d",
      edge: "#17191d",
      deck: [188, 352, 540, 56],
      hump: [510, 300, 230, 80],
      seat: [490, 248, 270, 62],
      shield: { x: 196, y: 150, w: 92, h: 240, rot: 0, rx: 22 },
      bars: { x: 242, y: 148 },
      lamp: [214, 176],
      tail: [748, 262],
      stripe: [250, 376, 150, 8],
      bolt: [430, 368]
    },
    elara: {
      alt: "Illustrated concept of the Lorven Elara scooter",
      fx: 330,
      fy: 436,
      fr: 54,
      rx: 670,
      ry: 436,
      rr: 54,
      body: "#F7F7F4",
      panel: "#D5DCE6",
      seatFill: "#1b1d22",
      line: "#1b1d22",
      edge: "#1b1d22",
      deck: [340, 396, 270, 38],
      hump: [530, 362, 120, 52],
      seat: [520, 324, 150, 46],
      shield: { x: 292, y: 214, w: 80, h: 190, rot: -4, rx: 32 },
      bars: { x: 336, y: 206 },
      lamp: [314, 246],
      tail: [660, 336],
      stripe: [360, 408, 80, 7],
      bolt: [455, 400]
    },
    velox: {
      alt: "Illustrated concept of the Lorven Velox S scooter",
      fx: 200,
      fy: 422,
      fr: 68,
      rx: 800,
      ry: 422,
      rr: 68,
      body: "#222733",
      panel: "#161a22",
      seatFill: "#0c0e12",
      line: "#F3EEE4",
      edge: "#F3EEE4",
      arch: "#F3EEE4",
      dark: true,
      deck: [186, 392, 560, 34],
      hump: [575, 356, 180, 52],
      seat: [560, 322, 185, 40],
      shield: { x: 118, y: 236, w: 168, h: 168, rot: -22, rx: 26 },
      bars: { x: 214, y: 214 },
      lamp: [156, 268],
      tail: [755, 328],
      stripe: [230, 404, 280, 7],
      spoiler: [690, 322],
      bolt: [470, 394]
    },
    cargo: {
      alt: "Illustrated concept of the Lorven Cargo scooter",
      fx: 230,
      fy: 412,
      fr: 78,
      rx: 690,
      ry: 412,
      rr: 78,
      body: "#E7E0D2",
      panel: "#D2CBBE",
      seatFill: "#17191d",
      line: "#17191d",
      edge: "#17191d",
      deck: [214, 358, 390, 50],
      hump: [350, 316, 150, 68],
      seat: [332, 268, 175, 58],
      box: [548, 196, 268, 176],
      shield: { x: 176, y: 140, w: 104, h: 236, rot: -6, rx: 36 },
      bars: { x: 232, y: 146 },
      lamp: [198, 188],
      tail: [792, 214],
      stripe: [236, 376, 120, 8],
      bolt: [400, 366]
    }
  };

  window.LorvenScooters = {
    markup: function (key) {
      return catalog[key] ? render(catalog[key]) : "";
    }
  };
})();
