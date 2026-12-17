export function findOAuthUser(users, uid, email) {
  const linked = uid && users.find(user => user.firebaseUid === uid);
  if (linked) return linked;

  const normalized = email?.trim().toLowerCase();
  if (!normalized) return undefined;
  return users.find(user => user.email?.trim().toLowerCase() === normalized);
}
