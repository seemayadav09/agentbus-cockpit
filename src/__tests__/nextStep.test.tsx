// @vitest-environment jsdom
// The first run's one next step: add an agent, sign it in, start a session.
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConvoColumn } from '../components/ConvoColumn';
import { NextStep } from '../components/NextStep';
import { SessionsColumn } from '../components/SessionsColumn';
import { nextStep } from '../data/nextStep';
import { createEmptyUsage } from '../data/turns';
import { RunnerInfo, SavedAgent, SessionDetail, SubscriptionList } from '../types';
import { click, render, unmountAll } from './helpers';

const CLAUDE: SavedAgent = { id: 'claude', name: 'Claude Code', harness: 'claude', access: 'subscription' };
const CODEX: SavedAgent = { id: 'codex', name: 'Codex', harness: 'codex', access: 'subscription' };
const subs = (): SubscriptionList => ({ subscriptions: [] });
// One machine, and what it reports of each CLI's own sign-in.
const machines = (claude: boolean, codex = false): RunnerInfo[] => [
  {
    id: 'r1',
    name: 'mac',
    role: 'runner',
    online: true,
    last_seen: '2026-12-06T10:00:00Z',
    labels: [],
    harnesses: [
      { name: 'claude', found: true, login: claude ? 'yes' : 'no' },
      { name: 'codex', found: true, login: codex ? 'yes' : 'no' },
    ],
  },
];

afterEach(unmountAll);

describe('nextStep', () => {
  it('says nothing before the agents are read, and once a session exists', () => {
    expect(nextStep(undefined, subs(), 0)).toBeNull();
    expect(nextStep([CLAUDE], subs(), 1)).toBeNull();
    expect(nextStep([], subs(), 3)).toBeNull();
  });
  it('with no agent, says add one', () => {
    expect(nextStep([], subs(), 0)).toEqual({ kind: 'add-agent' });
    expect(nextStep([], undefined, 0)).toEqual({ kind: 'add-agent' });
  });
  it('waits for the keys and the machines rather than flip from start to sign in', () => {
    expect(nextStep([CLAUDE], undefined, 0, machines(true))).toBeNull();
    expect(nextStep([CLAUDE], subs(), 0, undefined)).toBeNull();
  });
  it('with agents on a plan and no machine signed in, says sign in the first', () => {
    expect(nextStep([CLAUDE, CODEX], subs(), 0, machines(false))).toEqual({ kind: 'sign-in', agent: CLAUDE });
  });
  it('with one signed in on a machine, says start, on that agent', () => {
    expect(nextStep([CLAUDE, CODEX], subs(), 0, machines(false, true))).toEqual({ kind: 'start', agent: CODEX });
  });
  it('asks to bring a signed-in machine online before the first session', async () => {
    const offline = machines(true).map((m) => ({ ...m, online: false }));
    const step = nextStep([CLAUDE], subs(), 0, offline);
    expect(step).toEqual({ kind: 'machine-offline', agent: CLAUDE, machines: ['mac'] });
    const open = vi.fn();
    const r = await render(<NextStep step={step!} onSignIn={open} />);
    expect(r.container.querySelector('.next-step-title')?.textContent).toBe('Finish setting up your agent.');
    expect(r.container.textContent).toContain('Bring mac online to run Claude Code');
    expect(r.container.querySelector('.next-step-go')?.textContent).toBe('Open Machines');
    await click(r.container.querySelector('.next-step-go')!);
    expect(open).toHaveBeenCalledWith('claude');
  });
  it('where the service keeps no keys and lists no machines, an agent is taken as able to run', () => {
    expect(nextStep([CLAUDE], null, 0, null)).toEqual({ kind: 'start', agent: CLAUDE });
  });
});

describe('NextStep', () => {
  it('shows the step in the hint look, and its button does it', async () => {
    const add = vi.fn();
    const connect = vi.fn();
    const start = vi.fn();
    const a = await render(<NextStep step={{ kind: 'add-agent' }} onAddAgent={add} />);
    expect(a.container.querySelector('.next-step-title')?.textContent).toBe('Add your first agent.');
    expect(a.container.querySelector('.next-step-text')?.textContent).toContain('saved setup for a coding tool');
    expect(a.container.querySelector('.next-step-go')?.textContent).toBe('Add agent');
    await click(a.container.querySelector('.next-step-go')!);
    expect(add).toHaveBeenCalled();
    const c = await render(<NextStep step={{ kind: 'sign-in', agent: CLAUDE }} onSignIn={connect} />);
    expect(c.container.querySelector('.next-step-title')?.textContent).toBe('Finish setting up your agent.');
    expect(c.container.querySelector('.next-step-text')?.textContent).toBe('Sign in to Claude Code on the machine that will run it.');
    expect(c.container.querySelector('.form-hint')?.textContent).not.toMatch(/connect/i);
    expect(c.container.querySelector('.next-step-go')?.textContent).toBe('Open Machines');
    await click(c.container.querySelector('.next-step-go')!);
    expect(connect).toHaveBeenCalledWith('claude');
    const key = await render(<NextStep step={{ kind: 'sign-in', agent: { ...CLAUDE, access: 'key' } }} onSignIn={connect} />);
    expect(key.container.querySelector('.next-step-text')?.textContent).toBe('Set the required key.');
    expect(key.container.querySelector('.next-step-go')?.textContent).toBe('Set API key');
    expect(key.container.querySelector('.next-step-text')?.textContent).not.toContain('Sign in');
    const s = await render(<NextStep step={{ kind: 'start', agent: CODEX }} onNewSession={start} />);
    expect(s.container.querySelector('.next-step-title')?.textContent).toBe('Start your first session.');
    expect(s.container.querySelector('.next-step-text')?.textContent).toContain('Pick a project folder');
    expect(s.container.querySelector('.next-step-go')?.textContent).toBe('New session');
    await click(s.container.querySelector('.next-step-go')!);
    expect(start).toHaveBeenCalledWith('codex');
  });
  it('leaves out a button the source cannot act on', async () => {
    const r = await render(<NextStep step={{ kind: 'add-agent' }} />);
    expect(r.container.querySelector('.next-step-go')).toBeNull();
  });

  it('stands in the sessions column when that column is the one on screen', async () => {
    const r = await render(
      <SessionsColumn
        sessions={[]}
        selectedSessionId={null}
        onSelectSession={() => {}}
        empty
        noAgentYet
        guide={<NextStep step={{ kind: 'add-agent' }} onAddAgent={() => {}} />}
      />,
    );
    expect(r.container.querySelector('#sessions .empty')).toBeNull();
    expect(r.container.querySelector('#sessions .next-step-title')?.textContent).toBe('Add your first agent.');
    expect(r.container.querySelector('#sessions .next-step-go')?.textContent).toBe('Add agent');
    const plain = await render(
      <SessionsColumn sessions={[]} selectedSessionId={null} onSelectSession={() => {}} empty noAgentYet />,
    );
    expect(plain.container.querySelector('#sessions .empty')?.textContent).toBe('No sessions yet. Add an agent first.');
    expect(plain.container.querySelector('.next-step')).toBeNull();
  });
});

describe('an open session with no messages', () => {
  const session = {
    id: 's',
    title: 'work',
    agent: 'claude',
    folder: '/Users/ana/app',
    mode: 'direct',
    turns: 0,
    turnsList: [],
    usage: createEmptyUsage(),
  } as unknown as SessionDetail;

  it('names the task, the agent and the folder, and Send waits for a message', async () => {
    const r = await render(
      <ConvoColumn session={session} resumable selectedTurn={null} onSelectTurn={() => {}} agentName="Claude Code" onSend={async () => undefined} />,
    );
    expect(r.container.querySelector('.c-task-title')?.textContent).toBe('Give your agent a task.');
    expect(r.container.querySelector('.c-task-where')?.textContent).toBe('Claude Code · app');
    const input = r.container.querySelector('#input') as HTMLTextAreaElement;
    expect(document.activeElement).toBe(input);
    const go = () => r.container.querySelector('#c-reply .go') as HTMLButtonElement;
    expect(go().disabled).toBe(true);
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
    await act(async () => {
      setter.call(input, 'fix the gate');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(go().disabled).toBe(false);
  });
});
