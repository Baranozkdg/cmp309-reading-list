export function toJSONTransform(doc, ret) {
  if (ret.author && typeof ret.author === 'object' && ret.author._id) {
    ret.author = { id: ret.author._id.toString(), name: ret.author.name };
  } else if (ret.author && typeof ret.author === 'object' && ret.author.id && ret.author.name) {
    ret.author = { id: ret.author.id, name: ret.author.name };
  }

  if (ret._id) {
    ret.id = ret._id.toString();
    delete ret._id;
  }
  delete ret.__v;

  // Never expose the stored password hash, whichever model the transform is used on.
  delete ret.passwordHash;

  return ret;
}
