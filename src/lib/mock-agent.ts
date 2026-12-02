export function mockToolSelectCall(_prompt: string) {
  return {
    tool_call: {
      id: 'mock-001',
      type: 'function',
      function: {
        name: 'wind_tunnel_sweep',
        arguments: JSON.stringify({ start_deg: -6, end_deg: 6, step_deg: 2 }),
      },
    },
  };
}

export function mockExplainCall(_toolResult: object): string {
  return [
    '**Objective:** To investigate how lift coefficient varies with angle of attack for a symmetric airfoil using a virtual wind tunnel.',
    '',
    '**Method:** A thin-airfoil approximation (CL = 2π·α) was applied across angles of attack from −6° to 6° in 2° steps, yielding 7 data points. The simulation was executed in MatLite, a browser-based MATLAB-style compute engine.',
    '',
    '**Result:** CL increased linearly from approximately −0.659 at −6° to 0.659 at 6°, passing through zero at 0° as expected for a symmetric airfoil. This confirms the linear relationship predicted by thin-airfoil theory below stall.',
    '',
    '**Limitation:** This is a simplified thin-airfoil model valid only below stall (approximately 12° for a symmetric airfoil). It does not account for viscous effects, camber, compressibility, or three-dimensional flow.',
  ].join('\n');
}

export function mockQuotaError() {
  return { error: 'quota_exhausted', message: 'Rate limit reached. Try again later.' };
}

export function mockInvalidInputError() {
  return { error: 'invalid_input', message: 'start_deg must be between −8 and 8 (got −10)' };
}
