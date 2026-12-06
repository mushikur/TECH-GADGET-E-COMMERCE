import { Schema } from "mongoose";

export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const skuPattern = /^[A-Z0-9][A-Z0-9._-]{2,63}$/;
export const phonePattern = /^\+[1-9]\d{7,14}$/;

export const requiredText = (max = 160) => ({ type: String, required: true, trim: true, minlength: 1, maxlength: max });
export const optionalText = (max = 500) => ({ type: String, trim: true, maxlength: max });
export const nonNegativeInteger = (defaultValue?: number) => ({
  type: Number,
  required: true,
  min: 0,
  ...(defaultValue === undefined ? {} : { default: defaultValue }),
  validate: { validator: Number.isSafeInteger, message: "Must be a non-negative safe integer." },
});
export const positiveInteger = () => ({
  type: Number,
  required: true,
  min: 1,
  validate: { validator: Number.isSafeInteger, message: "Must be a positive safe integer." },
});
export const objectId = (ref: string, required = true) => ({ type: Schema.Types.ObjectId, ref, required });

const addressFields = {
  recipientName: requiredText(120),
  phone: { type: String, required: true, trim: true, match: phonePattern },
  line1: requiredText(200),
  line2: optionalText(200),
  area: requiredText(100),
  district: requiredText(100),
  division: requiredText(100),
  postalCode: optionalText(20),
  countryCode: { type: String, default: "BD", enum: ["BD"] },
};

export const addressSchema = new Schema(addressFields, { _id: false, strict: "throw" });

// Checkout can take the complete address in line1 without a separate locality selection.
export const orderAddressSchema = new Schema({
  ...addressFields,
  area: optionalText(100),
  district: optionalText(100),
  division: optionalText(100),
}, { _id: false, strict: "throw" });

export const attributeSchema = new Schema({
  name: requiredText(80),
  value: requiredText(160),
}, { _id: false, strict: "throw" });

export const mediaReferenceSchema = new Schema({
  asset: objectId("MediaAsset"),
  alt: optionalText(180),
  sortOrder: nonNegativeInteger(0),
}, { _id: false, strict: "throw" });
