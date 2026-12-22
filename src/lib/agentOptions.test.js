import { describe, expect, it } from 'vitest';
import { activeAgentOptions } from './agentOptions';

describe('active agent options', () => {
  it('keeps funding and assignment targets limited to active agents', () => {
    const users = [
      { _id: 'agent-1', role: 'AGENT', status: 'ACTIVE', name: 'Active agent' },
      { _id: 'agent-2', role: 'AGENT', status: 'PENDING', name: 'Pending agent' }
    ];
    const summary = [
      { agent: { id: 'agent-1', role: 'AGENT', status: 'ACTIVE', name: 'Active agent' } },
      { agent: { id: 'admin-1', role: 'ADMIN', status: 'ACTIVE', name: 'Administrator' } },
      { agent: { id: 'customer-1', role: 'CUSTOMER', status: 'ACTIVE', name: 'Customer' } }
    ];

    expect(activeAgentOptions(users, summary)).toEqual([
      { _id: 'agent-1', role: 'AGENT', status: 'ACTIVE', name: 'Active agent' }
    ]);
  });
});
