import { anthropic, AI_MODEL } from "./client";

export interface QuestionPaperInput {
  subjectName: string;
  className: string;
  boardType: string;
  examType: string;
  totalMarks: number;
  durationMinutes: number;
  syllabusTopics: string[];
  previousPapersContent?: string; // text extracted from previous papers
}

export interface QuestionPaperSection {
  name: string;
  instructions: string;
  questions: Array<{
    number: number;
    question: string;
    marks: number;
    answer?: string; // for marking scheme
  }>;
}

export interface GeneratedQuestionPaper {
  title: string;
  totalMarks: number;
  duration: string;
  generalInstructions: string[];
  sections: QuestionPaperSection[];
}

/**
 * Streams an AI-generated question paper.
 * Returns a ReadableStream for streaming to the client.
 */
export async function generateQuestionPaperStream(input: QuestionPaperInput) {
  const sectionA = Math.ceil(input.totalMarks * 0.3);
  const sectionB = Math.ceil(input.totalMarks * 0.4);
  const sectionC = input.totalMarks - sectionA - sectionB;

  const systemPrompt = `You are an expert educator creating exam question papers for Indian K-12 students.
You follow ${input.boardType} board curriculum guidelines strictly.
Always create balanced papers that test different cognitive levels (recall, understanding, application, analysis).
Format your output as valid JSON matching the GeneratedQuestionPaper structure.`;

  const userPrompt = `Create a complete ${input.examType} question paper for:

Subject: ${input.subjectName}
Class: ${input.className} (${input.boardType})
Total Marks: ${input.totalMarks}
Duration: ${input.durationMinutes} minutes

Syllabus Topics Covered:
${input.syllabusTopics.map((t, i) => `${i + 1}. ${t}`).join("\n")}

${
  input.previousPapersContent
    ? `Reference from previous papers (use similar style and difficulty):
${input.previousPapersContent.slice(0, 2000)}`
    : ""
}

Structure the paper as:
- Section A (Objective/MCQ): ${sectionA} marks, 1 mark each — test recall and basic understanding
- Section B (Short Answer): ${sectionB} marks, 2-3 marks each — test understanding and application
- Section C (Long Answer): ${sectionC} marks, 5-6 marks each — test analysis and higher-order thinking

Include:
1. General instructions for students
2. All questions with clear marks allocation
3. A marking scheme/answer key at the end

Return ONLY valid JSON. No markdown code blocks.`;

  return anthropic.messages.stream({
    model: AI_MODEL,
    max_tokens: 4000,
    system: systemPrompt,
    messages: [{ role: "user", content: userPrompt }],
  });
}

/**
 * Non-streaming version — returns the full generated paper.
 */
export async function generateQuestionPaper(
  input: QuestionPaperInput
): Promise<GeneratedQuestionPaper> {
  const stream = await generateQuestionPaperStream(input);
  const message = await stream.finalMessage();
  const content = message.content[0];
  if (content.type !== "text") throw new Error("Unexpected AI response type");

  try {
    return JSON.parse(content.text) as GeneratedQuestionPaper;
  } catch {
    throw new Error("AI returned invalid JSON for question paper");
  }
}
