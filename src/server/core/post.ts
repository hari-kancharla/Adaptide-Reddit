import { reddit } from '@devvit/web/server';

/** Title for the ADAPTIDE custom post. */
export const ADAPTIDE_POST_TITLE = 'ADAPTIDE - The Form Learned From Us';

/**
 * Create the ADAPTIDE custom post. `entry: 'default'` is explicit (it is also
 * the default) so the post opens on the lightweight inline splash entrypoint.
 */
export const createPost = async () => {
  return await reddit.submitCustomPost({
    title: ADAPTIDE_POST_TITLE,
    entry: 'default',
    textFallback: {
      text: 'ADAPTIDE - fight today, tomorrow it adapts to all of us. Open this post in a Reddit app to play.',
    },
  });
};
