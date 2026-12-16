// Insert markers must be captured before any insert of the same parent runs.
// The parity normalizer inlines DOM walk variables, so it cannot see a marker
// written as a root-relative path (`_el$.firstChild`): evaluated at insert
// time, after an earlier insert added nodes, it names the wrong node and the
// second child renders before the first. These cases compare the raw output's
// templates with Babel and require every marker to be a captured variable.

const { compileBabel, compileOxc } = require("./parity/harness");

const options = {
  moduleName: "r-dom",
  builtIns: ["For", "Show"],
  wrapConditionals: true,
  contextToCustomElements: true,
  staticMarker: "@once"
};

const cases = {
  adjacentHolesBeforeElement: "const a = <span>{x()}{y()}<br/></span>;",
  holesAroundText: "const a = <span>{x()}-{y()}<br/>z</span>;",
  boxedHolesAcrossLineBreak: "const a = <span>({x()}\n{y()})</span>;",
  boxedHoleAndComponent: "const a = <span>a{x()}<Comp/>{y()}b</span>;",
  holeAfterElement: "const a = <span>a<b/>{x()}c</span>;",
  holesBetweenElements: "const a = <div><i/>{x()}{y()}<b/>{z()}<u/></div>;"
};

function templates(code) {
  return [...code.matchAll(/_\$template\(`([^`]*)`/g)].map(match => match[1]);
}

function insertMarkers(code) {
  return [...code.matchAll(/_\$insert\(([^;]*)\);/g)].map(match => {
    const args = match[1];
    const last = args.slice(args.lastIndexOf(",") + 1).trim();
    return last;
  });
}

describe("insert markers", () => {
  for (const [name, source] of Object.entries(cases)) {
    test(name, () => {
      const babel = compileBabel(source, options);
      const oxc = compileOxc(source, name, options);
      expect(templates(oxc)).toEqual(templates(babel));
      for (const marker of insertMarkers(oxc)) {
        expect(marker).not.toMatch(/\.(firstChild|nextSibling)/);
      }
    });
  }
});
