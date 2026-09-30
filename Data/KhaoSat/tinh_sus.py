import csv
import sys
import io


def la_cot_likert(gia_tri_cot):
    co_du_lieu = False
    for v in gia_tri_cot:
        v = v.strip()
        if not v:
            continue
        co_du_lieu = True
        if v not in {"1", "2", "3", "4", "5"}:
            return False
    return co_du_lieu


def doc_csv(duong_dan):
    with io.open(duong_dan, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.reader(f))
    if len(rows) < 2:
        raise SystemExit("File CSV phải có dòng tiêu đề và ít nhất một dòng dữ liệu.")
    return rows[0], rows[1:]


def tim_cot_likert(header, data):
    cac_cot = []
    for idx in range(len(header)):
        cot = [r[idx] if idx < len(r) else "" for r in data]
        if la_cot_likert(cot):
            cac_cot.append(idx)
    return cac_cot


def tinh_sus_mot_nguoi(diem_10_cau):
    tong = 0
    for i, diem in enumerate(diem_10_cau):
        so_cau = i + 1
        if so_cau % 2 == 1:
            tong += diem - 1
        else:
            tong += 5 - diem
    return tong * 2.5


def xep_loai(diem_tb):
    if diem_tb >= 85:
        return "Excellent (Xuất sắc)"
    if diem_tb >= 70:
        return "Good (Tốt)"
    if diem_tb >= 50:
        return "OK (Chấp nhận được)"
    return "Poor (Kém)"


def main():
    duong_dan = sys.argv[1] if len(sys.argv) > 1 else "sus_mau.csv"
    header, data = doc_csv(duong_dan)
    cot_likert = tim_cot_likert(header, data)
    if len(cot_likert) < 10:
        raise SystemExit(
            f"Chỉ tìm thấy {len(cot_likert)} cột thang 1-5, cần tối thiểu 10 cột SUS. Kiểm tra lại file CSV."
        )

    cot_sus = cot_likert[:10]
    cot_bo_sung = cot_likert[10:14]

    print(f"File dữ liệu: {duong_dan}")
    if "mau" in duong_dan.lower():
        print("LƯU Ý: đây là DỮ LIỆU MẪU MINH HỌA, không phải kết quả khảo sát thật.")
    print(f"Số phản hồi: {len(data)}")
    print(f"10 cột SUS: {[header[i] for i in cot_sus]}")
    if cot_bo_sung:
        print(f"Cột bổ sung: {[header[i] for i in cot_bo_sung]}")
    print()

    diem_tung_nguoi = []
    for stt, row in enumerate(data, start=1):
        diem_10_cau = [int(row[i]) for i in cot_sus]
        diem = tinh_sus_mot_nguoi(diem_10_cau)
        diem_tung_nguoi.append(diem)
        print(f"Người {stt}: SUS = {diem:.1f}")

    trung_binh = sum(diem_tung_nguoi) / len(diem_tung_nguoi)
    print()
    print(f"Điểm SUS trung bình: {trung_binh:.1f} / 100")
    print(f"Xếp loại: {xep_loai(trung_binh)}")

    if cot_bo_sung:
        print()
        print("Điểm trung bình các câu bổ sung (thang 1-5):")
        for i in cot_bo_sung:
            gia_tri = [int(r[i]) for r in data if r[i].strip()]
            if gia_tri:
                print(f"- {header[i]}: {sum(gia_tri) / len(gia_tri):.2f}")


if __name__ == "__main__":
    main()
