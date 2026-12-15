FROM python:3.12-slim
WORKDIR /train
RUN pip install --no-cache-dir numpy==2.2.6
COPY scripts/train.py /train/
ENV OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
ENTRYPOINT ["python", "-u", "train.py"]
