/**
 * AI Generation API Route
 * Generates item names, descriptions, image prompts, and NPC dialog using OpenAI-compatible API
 */

import { NextRequest, NextResponse } from 'next/server';

interface GenerateRequest {
  type: 'name' | 'description' | 'image_prompt' | 'quest_title' | 'quest_description' | 'quest_objective' | 'quest_accept_text' | 'quest_in_progress_text' | 'quest_complete_text' | 'npc_dialog' | 'npc_portrait_prompt';
  context: {
    // Item context
    item_id?: string;
    name?: string;
    description?: string;
    item_type?: string;
    equip_slot?: string;
    rarity?: string;
    base_stats?: Record<string, number>;
    level_requirement?: number;
    item_level?: number;
    // Quest context
    quest_id?: string;
    title?: string;
    objective_type?: string;
    target_id?: string;
    quantity?: number;
    context_tag?: string;
    reward_xp?: number;
    reward_gold?: number;
    // NPC context
    npc_name?: string;
    npc_title?: string;
    personality_traits?: string[];
    speech_style?: string;
    dialog_context?: string; // e.g., "greeting", "farewell", "shop", "quest_offer"
    previous_text?: string; // Previous dialog line for continuity
  };
}

const SYSTEM_PROMPTS = {
  name: `You are a creative game item naming expert. Generate a single compelling, fantasy-themed item name based on the provided context. The name should:
- Be 2-4 words maximum
- Match the item's rarity (Common = simple, Legendary = epic/powerful sounding)
- Reflect the item type and equipment slot
- Be memorable and evocative

Respond with ONLY the item name, nothing else.`,

  description: `You are a creative game item description writer. Generate a compelling, immersive description for the item based on the provided context. The description should:
- Be 1-3 sentences
- Match the item's rarity in tone (Common = simple, Legendary = epic/mysterious)
- Hint at the item's stats or abilities
- Be suitable for a fantasy RPG game
- Create atmosphere and intrigue

Respond with ONLY the description text, nothing else.`,

  image_prompt: `You are an expert at crafting detailed image generation prompts for game item artwork. Create a detailed prompt for generating item art based on the provided context. The prompt should:
- Describe the item's appearance in vivid detail
- Include material, color, and texture details
- Specify art style (fantasy RPG, detailed, professional game art)
- Include lighting and atmosphere suggestions
- Match the rarity level in visual complexity (Common = simple, Legendary = ornate/glowing)
- Be optimized for AI image generation tools like Stable Diffusion or DALL-E

Respond with ONLY the image prompt, nothing else.`,

  quest_title: `You are a creative quest naming expert for fantasy RPG games. Generate a compelling quest title based on the provided context. The title should:
- Be 2-6 words maximum
- Be evocative and memorable
- Hint at the quest's objective without being too literal
- Match the quest's context (Tutorial = simple/clear, Main = epic, Side = interesting)
- Avoid generic titles like "Kill 10 Rats"

Respond with ONLY the quest title, nothing else.`,

  quest_description: `You are a creative quest description writer for fantasy RPG games. Generate an engaging quest description based on the provided context. The description should:
- Be 2-4 sentences
- Clearly explain what the player needs to do
- Add flavor and world-building
- Match the quest's context and tone
- Include motivation or stakes when appropriate
- Be written from the quest giver's perspective or as narrative text

Respond with ONLY the quest description text, nothing else.`,

  quest_objective: `You are a quest design expert for fantasy RPG games. Generate a clear, player-friendly objective text based on the provided context. The objective should:
- Be a single sentence or phrase
- Clearly state what the player needs to do
- Include the target and quantity
- Be actionable and specific
- Examples: "Collect 5 Iron Ore", "Defeat 10 Void Beetles", "Speak with the Quartermaster"

Respond with ONLY the objective text, nothing else.`,

  quest_accept_text: `You are a creative dialog writer for fantasy RPG NPCs. Generate what an NPC says when giving the player a quest. The dialog should:
- Be 1-3 sentences from the NPC's perspective
- Introduce the quest and explain why it's needed
- Match the quest's tone and context
- Show the NPC's personality and urgency
- Create motivation for the player to accept
- Examples: "Those void beetles have been terrorizing our supply lines. I need someone brave enough to cull their numbers.", "Ah, you look capable! I need someone to deliver this package to the quartermaster. Handle it with care."

Respond with ONLY the NPC dialog text, nothing else.`,

  quest_in_progress_text: `You are a creative dialog writer for fantasy RPG NPCs. Generate what an NPC says while the player is working on the quest. The dialog should:
- Be 1-2 sentences from the NPC's perspective
- Remind or encourage the player about the task
- Show anticipation or concern
- Be concise but supportive
- Examples: "Have you dealt with those beetles yet? Please hurry!", "The quartermaster is waiting for that delivery.", "Any progress on gathering that ore?"

Respond with ONLY the NPC dialog text, nothing else.`,

  quest_complete_text: `You are a creative dialog writer for fantasy RPG NPCs. Generate what an NPC says when the player completes the quest. The dialog should:
- Be 1-3 sentences from the NPC's perspective
- Express gratitude and acknowledge completion
- Match the quest's tone and importance
- Show relief or satisfaction
- Examples: "Excellent work! The supply routes are safe again.", "Perfect timing! The quartermaster will be pleased.", "You've done well. Take this as thanks for your efforts."

Respond with ONLY the NPC dialog text, nothing else.`,

  npc_dialog: `You are a creative dialog writer for fantasy RPG NPCs. Generate dialog text that an NPC would say, matching their personality and speech style perfectly. The dialog should:
- Be 1-3 sentences appropriate for the context
- Strongly reflect the NPC's personality traits
- Match the specified speech style consistently
- Feel natural and in-character
- Be engaging and memorable
- Avoid breaking the fourth wall

Personality traits should affect word choice, tone, and attitude. Speech styles should affect vocabulary and sentence structure:
- Formal: Proper grammar, polite, "Good day to you, traveler"
- Casual: Relaxed, contractions, "Hey there! What can I do for ya?"
- Archaic: Old English style, "Hark! What brings thee to mine shop?"
- Pirate: Seafaring slang, "Ahoy, matey! Lookin' fer some fine wares?"
- Medieval: Noble speech, "Well met, adventurer. How may I serve?"
- Scholarly: Intellectual, "Ah, a curious soul. What knowledge do you seek?"
- Gruff: Short, rough, "Yeah? What do you want?"
- Cheerful: Upbeat, enthusiastic, "Oh wonderful! A customer! How exciting!"
- Mysterious: Cryptic, enigmatic, "The winds whisper of your coming..."

Respond with ONLY the dialog text, nothing else.`,

  npc_portrait_prompt: `You are an expert at crafting detailed image generation prompts for NPC character portraits. Create a detailed prompt for generating a character portrait based on the provided context. The prompt should:
- Describe the character's appearance based on their role and personality
- Include details about age, expression, clothing, and accessories
- Specify art style (fantasy RPG, detailed, professional game art)
- Include lighting (usually warm, inviting lighting for friendly NPCs)
- Match personality traits in facial expression and body language
- Be optimized for AI image generation tools like Stable Diffusion or DALL-E
- Result in a portrait suitable for a dialog window (head/shoulders focus)

Respond with ONLY the image prompt, nothing else.`,
};

function buildUserPrompt(type: GenerateRequest['type'], context: GenerateRequest['context']): string {
  // Item prompts
  if (type === 'name' || type === 'description' || type === 'image_prompt') {
    const stats = context.base_stats 
      ? Object.entries(context.base_stats).map(([k, v]) => k + ': ' + v).join(', ')
      : 'none';

    const baseInfo = 
'Item Type: ' + (context.item_type || 'Equipment') + '\n' +
'Equipment Slot: ' + (context.equip_slot || 'None') + '\n' +
'Rarity: ' + (context.rarity || 'Common') + '\n' +
'Item Level: ' + (context.item_level || 1) + '\n' +
'Level Requirement: ' + (context.level_requirement || 0) + '\n' +
'Base Stats: ' + stats;

    switch (type) {
      case 'name':
        return 'Generate a name for this item:\n' + baseInfo;
      
      case 'description':
        return 'Generate a description for this item:\nName: ' + (context.name || 'Unknown Item') + '\n' + baseInfo;
      
      case 'image_prompt':
        return 'Generate an image prompt for this item:\nName: ' + (context.name || 'Unknown Item') + '\nDescription: ' + (context.description || 'A mysterious item') + '\n' + baseInfo;
    }
  }

  // Quest prompts
  if (type === 'quest_title' || type === 'quest_description' || type === 'quest_objective' || type === 'quest_accept_text' || type === 'quest_in_progress_text' || type === 'quest_complete_text') {
    const questInfo = 
'Objective Type: ' + (context.objective_type || 'Unknown') + '\n' +
'Target: ' + (context.target_id || 'Unknown') + '\n' +
'Quantity: ' + (context.quantity || 1) + '\n' +
'Context Tag: ' + (context.context_tag || 'Quest.Context.Side') + '\n' +
'Reward XP: ' + (context.reward_xp || 0) + '\n' +
'Reward Gold: ' + (context.reward_gold || 0);

    switch (type) {
      case 'quest_title':
        return 'Generate a quest title for this quest:\n' + questInfo;
      
      case 'quest_description':
        return 'Generate a quest description for this quest:\nTitle: ' + (context.title || 'Untitled Quest') + '\n' + questInfo;
      
      case 'quest_objective':
        return 'Generate a clear objective text for this quest:\nTitle: ' + (context.title || 'Untitled Quest') + '\n' + questInfo;
      
      case 'quest_accept_text':
        return 'Generate NPC dialog for accepting this quest:\nTitle: ' + (context.title || 'Untitled Quest') + '\nDescription: ' + (context.description || 'No description') + '\n' + questInfo;
      
      case 'quest_in_progress_text':
        return 'Generate NPC dialog while this quest is in progress:\nTitle: ' + (context.title || 'Untitled Quest') + '\nDescription: ' + (context.description || 'No description') + '\n' + questInfo;
      
      case 'quest_complete_text':
        return 'Generate NPC dialog for completing this quest:\nTitle: ' + (context.title || 'Untitled Quest') + '\nDescription: ' + (context.description || 'No description') + '\n' + questInfo;
    }
  }

  // NPC dialog prompts
  if (type === 'npc_dialog' || type === 'npc_portrait_prompt') {
    const npcInfo = 
'NPC Name: ' + (context.npc_name || 'Unknown NPC') + '\n' +
'Title: ' + (context.npc_title || 'None') + '\n' +
'Personality Traits: ' + (context.personality_traits?.join(', ') || 'friendly') + '\n' +
'Speech Style: ' + (context.speech_style || 'casual');

    switch (type) {
      case 'npc_dialog':
        let prompt = 'Generate dialog for this NPC:\n' + npcInfo + '\n\n';
        prompt += 'INSTRUCTION: ' + (context.dialog_context || 'Say something in character');
        if (context.previous_text) {
          prompt += '\n\nCurrent dialog text (improve or replace): "' + context.previous_text + '"';
        }
        return prompt;
      
      case 'npc_portrait_prompt':
        return 'Generate an image prompt for this NPC\'s portrait:\n' + npcInfo + '\nDescription: ' + (context.description || 'A fantasy RPG character');
    }
  }

  return 'Generate content based on the provided context.';
}

export async function POST(request: NextRequest) {
  try {
    const body: GenerateRequest = await request.json();
    const { type, context } = body;

    const validTypes = ['name', 'description', 'image_prompt', 'quest_title', 'quest_description', 'quest_objective', 'quest_accept_text', 'quest_in_progress_text', 'quest_complete_text', 'npc_dialog', 'npc_portrait_prompt'];
    if (!type || !validTypes.includes(type)) {
      return NextResponse.json(
        { error: `Invalid generation type. Must be one of: ${validTypes.join(', ')}` },
        { status: 400 }
      );
    }

    const apiUrl = process.env.OPENAI_API_URL;
    const apiKey = process.env.OPENAI_API_KEY;
    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

    if (!apiUrl || !apiKey) {
      return NextResponse.json(
        { error: 'AI API not configured. Set OPENAI_API_URL and OPENAI_API_KEY in environment.' },
        { status: 500 }
      );
    }

    const systemPrompt = SYSTEM_PROMPTS[type];
    const userPrompt = buildUserPrompt(type, context);

    // Build headers - OpenRouter needs additional headers
    const isOpenRouter = apiUrl.includes('openrouter.ai');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    };
    
    if (isOpenRouter) {
      headers['HTTP-Referer'] = process.env.BETTER_AUTH_URL || 'http://localhost:3000';
      headers['X-Title'] = 'SpacetimeDB Admin Portal';
    }

    console.log('AI Generate Request:', { type, model, apiUrl: apiUrl.substring(0, 30) + '...' });

    const response = await fetch(`${apiUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        max_tokens: type === 'image_prompt' ? 500 : 200,
        temperature: 0.8,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API error response:', response.status, errorText);
      return NextResponse.json(
        { error: 'AI generation failed', details: errorText },
        { status: response.status }
      );
    }

    const data = await response.json();
    console.log('AI API response:', JSON.stringify(data).substring(0, 200));
    
    const generatedText = data.choices?.[0]?.message?.content?.trim();

    if (!generatedText) {
      console.error('No content in response:', data);
      return NextResponse.json(
        { error: 'No content generated', details: 'The AI returned an empty response' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      type,
      result: generatedText,
      content: generatedText, // Legacy compatibility
    });

  } catch (error) {
    console.error('AI generation error:', error);
    return NextResponse.json(
      { error: 'Failed to generate content', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
