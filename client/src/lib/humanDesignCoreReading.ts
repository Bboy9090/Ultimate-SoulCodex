import { hasVerifiedHumanDesignTrust } from "./humanDesignTrust";
import { isHumanDesignProfile } from "../../../shared/human-design-profile";

const LINES = {
  1:{name:"Investigation",gift:"Build a reliable foundation of knowledge.",shadow:"Continuing research after enough information is available.",practice:"Decide what evidence is sufficient before starting."},
  2:{name:"Natural ability and retreat",gift:"Develop abilities with space for independent practice.",shadow:"Withdrawing without communicating what space is needed.",practice:"Set aside protected time and explain when you will reconnect."},
  3:{name:"Experimentation",gift:"Learn by testing and revising approaches.",shadow:"Treating every setback as proof that you have failed.",practice:"Choose a reversible experiment and record what actually changed."},
  4:{name:"Relationships and networks",gift:"Develop ideas through trusted connections.",shadow:"Confusing social obligation with genuine commitment.",practice:"Agree on expectations rather than relying on familiarity."},
  5:{name:"Practical solutions",gift:"Translate problems into useful approaches.",shadow:"Accepting other people's expectations without agreeing to them.",practice:"Clarify the problem, scope and responsibility before offering help."},
  6:{name:"Perspective and example",gift:"Integrate experience into a considered approach.",shadow:"Expecting yourself to demonstrate an ideal at all times.",practice:"Model a specific action rather than trying to embody perfection."},
} as const;
const AUTHORITIES: Record<string,{theme:string;practice:string;counterexample:string}> = {
  "lunar authority":{theme:"Perspective over time",practice:"For a nonurgent major choice, revisit your reasons over time, up to a lunar cycle if useful.",counterexample:"Do not postpone urgent care, safety, deadlines or ordinary decisions for a symbolic timing rule."},
  "splenic authority":{theme:"Immediate intuitive noticing",practice:"Notice your initial impression, then check it against relevant facts before acting.",counterexample:"An immediate impression may be mistaken or biased; it is not proof of safety."},
  "emotional authority":{theme:"Emotional perspective",practice:"For a nonurgent choice, review it after your immediate emotional intensity has changed.",counterexample:"Waiting alone does not guarantee a better outcome; use evidence and deadlines."},
  "sacral authority":{theme:"Response to an option",practice:"Notice your response to a specific option and compare it with your actual capacity.",counterexample:"Enthusiasm or bodily sensation does not establish that an option is safe or appropriate."},
  "ego authority":{theme:"Willingness and commitment",practice:"Name what you actually want and what resources a commitment requires.",counterexample:"Wanting something does not override obligations, consent or evidence."},
  "self-projected authority":{theme:"Direction through expression",practice:"Explain your own reasons aloud, then check whether the choice fits your priorities.",counterexample:"A convincing explanation is not proof that a choice is correct."},
  "mental authority":{theme:"Perspective through discussion",practice:"Talk through a nonurgent choice with someone trusted while retaining your own decision.",counterexample:"Agreement from another person does not verify the decision."},
};
export function humanDesignCoreReading(data:Record<string,unknown>|null|undefined){
  if(!data||!hasVerifiedHumanDesignTrust(data))return null;
  const profile=String(data.profile).trim();
  if(!isHumanDesignProfile(profile))return null;
  const authority=AUTHORITIES[String(data.authority).trim().toLowerCase().replace(/\s+/g," ")];
  if(!authority)return null;
  const [first,second]=profile.split("/").map(Number) as [keyof typeof LINES,keyof typeof LINES];
  return {profile,lines:[
    {line:first,side:"Personality",...LINES[first]},
    {line:second,side:"Design",...LINES[second]},
  ],authority,notice:"Traditional symbolic interpretation, not a personality test, medical assessment or instruction to override practical judgment."};
}
