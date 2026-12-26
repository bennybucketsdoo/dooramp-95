FROM node:22-alpine
WORKDIR /app
COPY --chown=node:node server.cjs dooramp-95.html ws-LICENSE.txt ./
ENV NODE_ENV=production PORT=9595 ROOM_ORIGINS=http://127.0.0.1:9595,null
USER node
EXPOSE 9595
HEALTHCHECK --interval=20s --timeout=5s --start-period=5s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","server.cjs","--lan","--file","dooramp-95.html"]
