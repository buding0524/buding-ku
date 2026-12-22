# syntax=docker/dockerfile:1

# Use the official Node.js 24 image, which includes git for cloning the
# submitted public repository. Node 24 matches the runtime tested locally.
FROM public.ecr.aws/docker/library/node:24

WORKDIR /app

# The public repository that the teacher clones when building this image.
RUN git clone https://github.com/buding0524/buding-ku.git .

# The runtime uses only Node.js built-in modules, so no npm install is needed
# inside the image. The CLI reads from stdin and writes to stdout.
ENTRYPOINT ["node", "src/index.js"]
