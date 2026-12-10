// hCaptcha loads a third-party script and needs a site key; neither applies inside the control.
import React from "react";

const HCaptcha = React.forwardRef<unknown, Record<string, unknown>>(function HCaptcha() {
  return null;
});

export default HCaptcha;
