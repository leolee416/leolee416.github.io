// Source times refer to the nine recorded calls in the R2R episode 7 film.
// Each movement ends with 2.4 seconds of its last unannotated front view.
const routeReviewSeconds = 2.4;
const routeCalls = [
  { at: 0, title: "Observe the bedroom", code: "obs = robot.observe()" },
  { at: 2.10, title: "Turn left", code: "nav.move_to(yaw_rad=1.571)",
    review: "Is the bedroom exit in view, or should the robot turn farther left?" },
  { at: 4.65, title: "Face the doorway", code: "nav.move_to(yaw_rad=0.838)",
    review: "Which patch of floor leads through the open bedroom door?" },
  { at: 6.80, title: "Move to the floor point", code: "nav.navigate_to_pixel((554, 994))", pixel: [554,994],
    review: "At the doorway, which direction leads toward the staircase?" },
  { at: 10.15, title: "Turn right", code: "nav.move_to(yaw_rad=-0.791)",
    review: "After turning, how much room is there to advance into the hall?" },
  { at: 12.10, title: "Advance into the hall", code: "nav.move_to(x_m=1.25, y_m=-0.26)",
    review: "Which floor point would carry the robot along the railing toward the far doorway?" },
  { at: 15.85, title: "Follow the next floor point", code: "nav.navigate_to_pixel((751, 718))", pixel: [751,718],
    review: "From this landing, where is the entrance to the office?" },
  { at: 21.80, title: "Move through the doorway", code: "nav.move_to(x_m=0.44, y_m=-0.34)",
    review: "Does the room beyond the door match the office in the instruction?" },
  { at: 24.15, title: "Finish the route", code: "ReturnAnswer(…)" }
];
