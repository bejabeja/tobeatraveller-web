// MapLibre draws the basemap with WebGL2 and throws without it (no graphics card, a virtual machine,
// some automated browsers). Thrown from an effect, it took the whole page down: home and Explore
// showed "Something went wrong". The trial context is released as soon as it has answered.
export const canDrawVectorMap = () => {
  const context = document.createElement("canvas").getContext("webgl2");
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!context;
};
