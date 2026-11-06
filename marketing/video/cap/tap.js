ObjC.import("CoreGraphics");
ObjC.import("Foundation");
function run(argv) {
  const x = parseFloat(argv[0]), y = parseFloat(argv[1]);
  const p = { x: x, y: y };
  const post = (type) => {
    const e = $.CGEventCreateMouseEvent($(), type, p, $.kCGMouseButtonLeft);
    $.CGEventPost($.kCGHIDEventTap, e);
  };
  post($.kCGEventMouseMoved);
  $.NSThread.sleepForTimeInterval(0.25);
  post($.kCGEventLeftMouseDown);
  $.NSThread.sleepForTimeInterval(0.12);
  post($.kCGEventLeftMouseUp);
  return "tap " + x + "," + y;
}
