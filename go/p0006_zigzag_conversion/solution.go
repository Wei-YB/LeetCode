package p0006

// https://leetcode.com/problems/zigzag-conversion/

func convert(s string, numRows int) string {
	if numRows == 1 || numRows >= len(s) {
		return s
	}
	result := make([]byte, 0, len(s))
	period := 2 * (numRows - 1)
	for row := range numRows {
		for i := 0; i-row < len(s); i += period {
			left := i - row
			right := i + row
			if left >= 0 {
				result = append(result, s[left])
			}
			if row > 0 && row < numRows-1 && right < len(s) {
				result = append(result, s[right])
			}
		}
	}

	return string(result)
}
