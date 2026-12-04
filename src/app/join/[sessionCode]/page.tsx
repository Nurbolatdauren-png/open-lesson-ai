import StudentQuiz from "@/components/student-quiz";

export default async function JoinQuizPage({
  params,
}: {
  params: Promise<{ sessionCode: string }>;
}) {
  const { sessionCode } = await params;
  return <StudentQuiz code={sessionCode.toUpperCase()} />;
}
