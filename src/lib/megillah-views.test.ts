import assert from "node:assert/strict";
import { viewCountOf, viewLabel } from "./megillah-view-label";

assert.equal(viewLabel(0), "0 views");
assert.equal(viewLabel(1), "1 view");
assert.equal(viewLabel(124), "124 views");
assert.equal(viewLabel(1200), "1,200 views");
assert.equal(viewCountOf({ "108": 4 }, 108), 4);
assert.equal(viewCountOf({}, 12), 0);
console.log("megillah view labels ok");
