// oxlint-disable-next-line typescript/no-explicit-any
type IAnyObject = Record<any, any>;

const { isArray } = Array;

// oxlint-disable-next-line typescript/no-unnecessary-type-parameters
const isPlainObject = <InferredType extends IAnyObject = IAnyObject>(
  val: unknown,
): val is InferredType => Object.prototype.toString.call(val) === "[object Object]";

/**
 * Deep merge objects to the first one
 *
 * @param originObject - Object to be merged into
 * @param overrideObjects - Objects to merge into the first one
 * @returns Merged object
 */
export const deepAssign = <
  TargetObject extends IAnyObject,
  MergedObject extends IAnyObject = TargetObject,
  // oxlint-disable-next-line typescript/no-unnecessary-type-parameters
  FinalObject extends Partial<TargetObject> & Partial<MergedObject> = TargetObject & MergedObject,
>(
  originObject: TargetObject,
  ...overrideObjects: (MergedObject | null | undefined)[]
): FinalObject => {
  if (overrideObjects.length === 0) return originObject as unknown as FinalObject;

  /** Object being merged */
  const assignObject = overrideObjects.shift();

  if (assignObject) {
    Object.entries(assignObject).forEach(([property, value]) => {
      if (property === "__proto__" || property === "constructor") return;
      if (isPlainObject(originObject[property]) && isPlainObject(value)) {
        deepAssign(originObject[property], value);
      } else if (isArray(value)) {
        (originObject as IAnyObject)[property] = [...(value as unknown[])];
      } else if (isPlainObject(value)) {
        (originObject as IAnyObject)[property] = {
          ...value,
        };
      } else {
        (originObject as IAnyObject)[property] = assignObject[property] as unknown;
      }
    });
  }

  return deepAssign(originObject, ...overrideObjects);
};
