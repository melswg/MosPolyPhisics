const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function element() {
  return {
    attributes: {}, children: [], classList: { add() {} },
    replaceChildren() { this.children = []; },
    appendChild(child) { this.children.push(child); },
    setAttribute(key, value) { this.attributes[key] = String(value); },
  };
}
const context = { window: {}, document: { createElementNS() { return element(); } } };
vm.runInNewContext(fs.readFileSync("frontend/js/avatar.js", "utf8"), context);
function nodes(root) { return [root, ...root.children.flatMap(nodes)]; }
const expected = new Set(["hoodie", "labcoat", "happy", "wink", "wow", "graduate", "space", "glasses", "goggles", "headphones"]);
const found = new Set();
for (const face of ["smile", "happy", "wink", "wow"]) {
  for (const outfit of ["none", "hoodie", "labcoat"]) {
    for (const hat of ["none", "graduate", "space"]) {
      const host = element();
      const config = { face, outfit, hat, color: "gold", accessory: "glasses" };
      context.window.MosAvatar.render(host, config);
      assert.equal(host.children.length, 1);
      assert.equal(host.children[0].attributes.viewBox, "240 220 520 520");
      const images = nodes(host).filter((node) => node.attributes.href);
      const names = images.map((node) => node.attributes.href.match(/^\/assets\/avatar\/(\w+)\.png\?v=20261024$/)?.[1]);
      assert.ok(names.every((name) => expected.has(name)));
      if (face !== "smile") assert.ok(names.includes(face));
      if (outfit !== "none") assert.equal(names.includes(outfit), hat !== "space");
      if (hat !== "none") assert.ok(names.includes(hat));
      names.forEach((name) => found.add(name));
      // Повторный рендер заменяет слои, не накапливая старую основу с орбитами
      context.window.MosAvatar.render(host, config);
      assert.equal(host.children.length, 1);
      assert.ok(!JSON.stringify(host).includes("mas.svg"));
    }
  }
}
for (const color of ["purple", "blue", "mint", "pink", "gold"]) {
  for (const accessory of ["none", "glasses", "goggles", "headphones"]) {
    for (const hat of ["none", "graduate", "space"]) {
      const config = { color, face: "wow", outfit: "hoodie", accessory, hat };
      const saved = JSON.stringify(config);
      const host = element();
      context.window.MosAvatar.render(host, config);
      const images = nodes(host).filter(node => node.attributes.href);
      const names = images.map(node => node.attributes.href.split("/").pop().split(".png")[0]);
      names.forEach(name => found.add(name));
      assert.equal(names.includes("headphones"), accessory === "headphones" && hat !== "space");
      if (["glasses", "goggles"].includes(accessory)) assert.ok(names.includes(accessory));
      assert.ok(images.every(node => !node.attributes.transform));
      assert.equal(JSON.stringify(config), saved, "Rendering a suit must preserve the user's choices");
      if (hat === "space") {
        assert.ok(!names.includes("hoodie"));
        context.window.MosAvatar.render(host, { ...config, hat: "none" });
        const restored = nodes(host).filter(node => node.attributes.href).map(node => node.attributes.href);
        assert.ok(restored.includes("/assets/avatar/hoodie.png?v=20261024"));
        if (accessory === "headphones") assert.ok(restored.includes("/assets/avatar/headphones.png?v=20261024"));
      }
    }
  }
}
assert.deepEqual(found, expected);
const preview = element();
context.window.MosAvatar.render(preview, { color: "gold", outfit: "hoodie" }, { orbits: true });
assert.equal(preview.children[0].attributes.viewBox, "0 0 1000 1000");
assert.equal(nodes(preview).filter((node) => "data-orbits" in node.attributes).length, 1);
const frontOrbits = preview.children[0].children.find(node => "data-orbits-front" in node.attributes);
assert.ok(frontOrbits, "Large preview needs front arcs that wrap around the character");
assert.equal(nodes(preview).filter(node => "data-orbit-bead" in node.attributes).length, 3);
assert.ok(preview.children[0].children.indexOf(frontOrbits) > preview.children[0].children.findIndex(node => node.attributes.href?.includes("hoodie.png")), "Front arcs must render above clothing");
const miniature = element();
context.window.MosAvatar.render(miniature, { color: "gold", outfit: "hoodie" });
assert.equal(nodes(miniature).filter((node) => "data-orbits" in node.attributes).length, 0);
assert.equal(nodes(miniature).filter((node) => "data-orbits-front" in node.attributes || "data-orbit-bead" in node.attributes).length, 0);
const secondPreview = element();
context.window.MosAvatar.render(secondPreview, { color: "blue", outfit: "labcoat" }, { orbits: true });
const ids = [...nodes(preview), ...nodes(secondPreview)].map(node => node.attributes.id).filter(Boolean);
assert.equal(new Set(ids).size, ids.length, "Two previews must not share gradient, clip or shadow IDs");
context.window.MosAvatar.render(secondPreview, { color: "blue" });
assert.equal(nodes(secondPreview).filter(node => "data-orbits" in node.attributes || "data-orbits-front" in node.attributes).length, 0);
const host = element();
context.window.MosAvatar.render(host, { face: "../../bad", outfit: "https://example.org", hat: "<svg>" });
assert.ok(nodes(host).every((node) => !node.attributes.href));
console.log("Avatar layers and orbit-free base checks passed");

for (const outfit of ["winter_sweater", "winter_scarf"]) {
  for (const hat of ["winter_hat", "santa_hat"]) {
    const host = element();
    const config = { color: "snow", face: "smile", outfit, hat, accessory: "snowflake", snowflake_color: "rose" };
    const before = JSON.stringify(config);
    context.window.MosAvatar.render(host, config);
    assert.equal(host.children[0].attributes.viewBox, "200 100 600 710");
    const version = outfit === "winter_sweater" ? "20261129-round" : "20261129";
    assert.ok(nodes(host).some(n => n.attributes.href === `/assets/avatar/${outfit}.svg?v=${version}`));
    assert.ok(nodes(host).some(n => n.attributes.href === `/assets/avatar/${hat}.svg?v=20261129`));
    assert.ok(nodes(host).some(n => n.attributes["data-snowflake"] === "" && n.attributes.stroke === "#FFBEDB"));
    assert.ok(nodes(host).some(n => n.attributes["stop-color"] === "#F4FDFF"));
    context.window.MosAvatar.render(host, { ...config, hat: "space" });
    assert.ok(!nodes(host).some(n => /\.svg\?v=20261129/.test(n.attributes.href || "")));
    assert.equal(JSON.stringify(config), before);
  }
}
console.log("Winter outfits, snow skin and accessory compatibility passed");

const snowPreview = element();
context.window.MosAvatar.render(snowPreview, { color: "snow", hat: "winter_hat", outfit: "winter_scarf" }, { orbits: true });
const snowGradients = nodes(snowPreview).filter(node => /-orbit-(tube|bead)$/.test(node.attributes.id || ""));
assert.equal(snowGradients.length, 2);
for (const gradient of snowGradients) {
  assert.ok(gradient.children.some(stop => stop.attributes["stop-color"] === "#BDE9F3"), "Snow orbits and electrons must share the body's icy blue palette");
  assert.ok(gradient.children.every(stop => !["#D7B6E7", "#AD7AC1", "#E5CEF0", "#79528D"].includes(stop.attributes["stop-color"])), "Snow must not keep purple orbit colors");
}
