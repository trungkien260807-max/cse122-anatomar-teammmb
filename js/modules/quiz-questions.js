export async function loadPublishedQuestions(api) {
  const questions = await api.list("quizQuestions", { status: "published" });
  return (questions ?? []).filter((q) => q.status === "published");
}
