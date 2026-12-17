import { describe, expect, it } from "vitest";
import { compact, engagementRate, feedOrder, followerSummary, newPost, parseCount, weekCounts, type FollowerLog } from "./social";

const post = (patch: Parameters<typeof newPost>[1]) => newPost("b1", patch);

describe("feedOrder", () => {
  it("puts planned posts (newest first) above posted ones and leaves out ideas and stories", () => {
    const list = [
      post({ id: "old", date: "2026-12-01", status: "posted", title: "a" }),
      post({ id: "new", date: "2026-12-10", status: "posted", title: "b" }),
      post({ id: "soon", date: "2026-12-18", status: "drafting", title: "c" }),
      post({ id: "later", date: "2026-12-20", status: "idea", title: "d" }),
      post({ id: "story", date: "2026-12-19", status: "ready", format: "story", title: "e" }),
      post({ id: "far", date: "2026-12-25", status: "scheduled", title: "f" }),
      post({ id: "tt", date: "2026-12-25", status: "scheduled", platform: "tt", title: "g" }),
    ];
    expect(feedOrder(list, "ig").map((p) => p.id)).toEqual(["far", "soon", "new", "old"]);
  });
});

describe("weekCounts", () => {
  it("counts planned and posted posts per platform in the Monday–Sunday week", () => {
    const list = [
      post({ date: "2026-12-14", status: "posted" }),
      post({ date: "2026-12-20", status: "drafting" }),
      post({ date: "2026-12-21", status: "drafting" }),
      post({ date: "2026-12-16", status: "idea" }),
    ];
    const { planned, done } = weekCounts(list, "2026-12-17");
    expect(planned.get("ig")).toBe(2);
    expect(done.get("ig")).toBe(1);
  });
});

describe("numbers", () => {
  it("parses counts like 12.4k and rejects junk", () => {
    expect(parseCount("12.4k")).toBe(12400);
    expect(parseCount("1,250")).toBe(1250);
    expect(parseCount("")).toBeNull();
    expect(parseCount("abc")).toBeNaN();
  });
  it("shortens big numbers", () => {
    expect(compact(950)).toBe("950");
    expect(compact(12400)).toBe("12.4k");
    expect(compact(null)).toBe("–");
  });
  it("works out engagement from posts with a reach", () => {
    const rate = engagementRate([post({ reach: 1000, likes: 50, comments: 10, saves: 40 }), post({ reach: null, likes: 999 })]);
    expect(rate).toBeCloseTo(0.1);
  });
  it("sums follower change since the last count before the month", () => {
    const logs: FollowerLog[] = [
      { id: "1", brand_id: "b1", platform: "ig", date: "2026-11-28", followers: 1000 },
      { id: "2", brand_id: "b1", platform: "ig", date: "2026-12-10", followers: 1100 },
      { id: "3", brand_id: "b1", platform: "ig", date: "2026-12-16", followers: 1150 },
    ];
    const s = followerSummary(logs, "2026-12-01", "2026-12-31").get("ig");
    expect(s).toMatchObject({ now: 1150, change: 150 });
  });
});
