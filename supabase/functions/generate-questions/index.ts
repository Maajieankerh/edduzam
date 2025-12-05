import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { subject, year, count = 60, examType = "NECO" } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const systemPrompt = `You are an expert ${examType} examination question writer for Nigerian secondary education. Create original, curriculum-aligned practice questions that follow ${examType} standards and format.

CRITICAL REQUIREMENTS:
1. Generate exactly ${count} questions
2. Each question must have 4 options (A, B, C, D)
3. Indicate the correct answer (A, B, C, or D)
4. Questions must cover the full ${subject} curriculum appropriate for ${examType} ${year} level
5. Questions should test understanding, application, and problem-solving
6. Use clear, unambiguous language
7. Ensure questions are age-appropriate and culturally relevant to Nigerian students

Return ONLY a valid JSON array with this exact structure:
[
  {
    "question": "Question text here",
    "option_a": "First option",
    "option_b": "Second option",
    "option_c": "Third option",
    "option_d": "Fourth option",
    "correct_answer": "A"
  }
]`;

    const userPrompt = `Generate ${count} original ${examType}-style ${subject} questions for year ${year}. Cover diverse topics from the curriculum including:

${subject === "English" || subject === "Use of English" ? `
- Comprehension and interpretation
- Grammar (tenses, parts of speech, sentence structure)
- Vocabulary and word usage
- Literary devices and figures of speech
- Oral English (stress, intonation)
- Summary writing concepts
` : subject === "Physics" ? `
- Mechanics (motion, forces, energy)
- Electricity and magnetism
- Waves and optics
- Heat and thermodynamics
- Modern physics (atoms, radioactivity)
- Practical physics concepts
` : subject === "Chemistry" ? `
- Atomic structure and bonding
- Chemical reactions and equations
- Acids, bases, and salts
- Organic chemistry basics
- Periodic table and elements
- Chemical calculations (moles, stoichiometry)
` : subject === "Biology" ? `
- Cell biology and organization
- Nutrition and digestion
- Transport systems
- Respiration and excretion
- Reproduction and genetics
- Ecology and adaptation
` : subject === "Mathematics" ? `
- Algebra and equations
- Geometry and mensuration
- Trigonometry
- Statistics and probability
- Number systems
- Calculus basics
` : subject === "Geography" ? `
- Physical geography (landforms, climate, vegetation)
- Human geography (population, settlement, migration)
- Environmental issues
- Map reading and interpretation
- Economic geography
- Regional geography of Nigeria and Africa
` : subject === "Economics" ? `
- Basic economic concepts
- Production, distribution, and consumption
- Market structures and pricing
- Money and banking
- Public finance and fiscal policy
- International trade
` : subject === "Government" ? `
- Forms and systems of government
- Nigerian constitution and federalism
- Citizenship and civil society
- Political parties and electoral systems
- Separation of powers
- International relations
` : subject === "Literature" ? `
- Literary terms and devices
- Poetry analysis
- Drama and prose
- African and Nigerian literature
- Character and theme analysis
- Literary periods and movements
` : subject === "Agricultural Science" ? `
- Crop production and management
- Animal husbandry
- Soil science
- Farm tools and machinery
- Agricultural economics
- Pest and disease control
` : subject === "Commerce" ? `
- Trade and commerce
- Business organizations
- Marketing and distribution
- Banking and finance
- Insurance and transportation
- Documents in commerce
` : subject === "Accounting" ? `
- Basic accounting principles
- Books of accounts
- Financial statements
- Depreciation
- Partnership and company accounts
- Cost accounting
` : subject === "Civic Education" ? `
- Values and national identity
- Human rights and responsibilities
- Democracy and governance
- Rule of law
- Community service
- Inter-group relations
` : subject === "Christian Religious Studies" ? `
- Old Testament studies
- New Testament studies
- Christian doctrine and ethics
- Church history
- Christian life and worship
- Contemporary issues
` : subject === "Islamic Studies" ? `
- Quran and Hadith
- Islamic beliefs and practices
- Islamic law (Sharia)
- Islamic history
- Islamic ethics and morality
- Contemporary issues in Islam
` : ""}

Remember: Return ONLY the JSON array, no additional text or markdown formatting.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI Gateway error:", response.status, errorText);
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices[0].message.content;
    
    // Parse the JSON response
    let questions;
    try {
      // Remove markdown code blocks if present
      const cleanContent = content.replace(/```json\n?|\n?```/g, '').trim();
      questions = JSON.parse(cleanContent);
    } catch (parseError) {
      console.error("Failed to parse AI response:", content);
      throw new Error("Failed to parse generated questions");
    }

    return new Response(JSON.stringify({ questions }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error generating questions:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error" 
      }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
