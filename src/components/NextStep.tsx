import React from 'react';
import { NextStep as Step } from '../data/nextStep';
import { harnessName, SESSION } from '../words';
import { Button } from './Controls';
import { HintIcon } from './Icons';
import { Notice } from './Notice';

// The first run's one next step (data/nextStep.ts): a heading, the one
// instruction that applies, and the one thing to do. The button is left out
// when the source cannot do it.
export const NextStep: React.FC<{
  step: Step;
  onAddAgent?: () => void;
  // Opens where the agent signs in: Machines for a plan, Keys for a key.
  onSignIn?: (agentId: string) => void;
  onNewSession?: (agentId?: string) => void;
}> = ({ step, onAddAgent, onSignIn, onNewSession }) => {
  let title: string;
  let text: string;
  let label: string;
  let act: (() => void) | undefined;
  switch (step.kind) {
    case 'add-agent':
      title = 'Add your first agent.';
      text = 'An agent is a saved setup for a coding tool. It defines which model it uses and how it works in your project.';
      label = 'Add agent';
      act = onAddAgent;
      break;
    case 'sign-in': {
      const plan = step.agent.access === 'subscription';
      title = 'Finish setting up your agent.';
      text = plan
        ? `Sign in to ${harnessName(step.agent.harness)} on the machine that will run it.`
        : 'Set the required key.';
      label = plan ? 'Open Machines' : 'Set API key';
      act = onSignIn && (() => onSignIn(step.agent.id));
      break;
    }
    case 'machine-offline':
      title = 'Finish setting up your agent.';
      text = `Bring ${step.machines.join(', ')} online to run ${harnessName(step.agent.harness)}.`;
      label = 'Open Machines';
      act = onSignIn && (() => onSignIn(step.agent.id));
      break;
    default:
      title = 'Start your first session.';
      text = 'A session keeps the conversation and work for a task together. Pick a project folder, then tell the agent what you want to do.';
      label = `New ${SESSION}`;
      act = onNewSession && (() => onNewSession(step.agent?.id));
  }
  return (
    <Notice kind="hint" className="next-step">
      <HintIcon />
      <span className="next-step-copy">
        <span className="next-step-title">{title}</span>
        <span className="next-step-text">{text}</span>
      </span>
      {act && (
        <Button kind="secondary" small className="next-step-go" onClick={act}>
          {label}
        </Button>
      )}
    </Notice>
  );
};
