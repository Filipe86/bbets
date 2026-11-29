import {onRequest} from "firebase-functions/v2/https";

export const bbetsAiBotApi = onRequest((request, response) => {
  response.status(200).json({
    status: "ok",
  });
});
