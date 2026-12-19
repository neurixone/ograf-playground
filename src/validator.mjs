// Bundled into vendor/validator.js by `npm run build`.
// Validates an OGraf manifest against the official EBU OGraf v1 JSON schemas (MIT, EBU).
import Ajv2020 from "ajv/dist/2020.js";
import graphics from "./schemas/graphics/schema.json";
import action from "./schemas/lib/action.json";
import num from "./schemas/lib/constraints/number.json";
import str from "./schemas/lib/constraints/string.json";
import bool from "./schemas/lib/constraints/boolean.json";
import gddObject from "./schemas/gdd/object.json";
import gddBasic from "./schemas/gdd/basic-types.json";
import gddTypes from "./schemas/gdd/gdd-types.json";
import gddPlayout from "./schemas/gdd/playout-options.json";

const ajv = new Ajv2020({ strict: false, allErrors: true });
for (const s of [action, num, str, bool, gddObject, gddBasic, gddTypes, gddPlayout, graphics]) ajv.addSchema(s);
const validate = ajv.getSchema(graphics.$id);

export function validateManifest(manifest) {
  const ok = validate(manifest);
  return { ok, errors: ok ? [] : validate.errors.map((e) => ({ path: e.instancePath || "/", message: e.message })) };
}
