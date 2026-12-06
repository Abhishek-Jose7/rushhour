# missing-timeout

Give outbound calls a finite timeout and propagate the request's abort signal when the operation should end with the client. Choose a timeout appropriate to the upstream; preserve existing retry behavior and handle aborts separately from service failures.
